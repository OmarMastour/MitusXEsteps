"""Load, clean and summarise the smart-insole CSV.

Cleaning rules:
- insole_worn_h == 0  -> "not_worn": values are missing (NaN), never zero steps.
- 0 < insole_worn_h < 8 -> "short_wear": raw values kept for the tooltip, excluded from all statistics.
- insole_worn_h >= 8  -> "valid".
"""
from __future__ import annotations

from datetime import date, timedelta
from pathlib import Path
from typing import Literal, Optional

import pandas as pd

from rules import THRESHOLDS

METRICS = ["steps", "walking_min", "avg_step_length_cm", "gait_speed_m_s"]


def load_csv(path: str | Path) -> pd.DataFrame:
    df = pd.read_csv(path, parse_dates=["date"]).sort_values("date").reset_index(drop=True)
    df["event"] = df["event"].astype("string").fillna("")
    worn = df["insole_worn_h"].fillna(0)
    df["status"] = "valid"
    df.loc[worn < THRESHOLDS["min_wear_hours"], "status"] = "short_wear"
    df.loc[worn <= 0, "status"] = "not_worn"
    df.loc[df["status"] == "not_worn", METRICS] = float("nan")
    df["valid"] = df["status"] == "valid"
    # Calendar 7-day rolling median over valid days only (gaps are skipped, not counted as 0).
    valid_steps = df["steps"].where(df["valid"])
    df["steps_median_7d"] = (
        valid_steps.set_axis(df["date"]).rolling("7D", min_periods=THRESHOLDS["min_valid_days_in_window"])
        .median().to_numpy()
    )
    return df


def _median(s: pd.Series) -> Optional[float]:
    s = s.dropna()
    return None if s.empty else round(float(s.median()), 3)


def summarise(df: pd.DataFrame, as_of: Optional[date] = None,
              window: Literal["calendar", "last_valid"] = "calendar") -> dict:
    """Baseline (first N valid days) vs a recent window ending on `as_of` (the visit date).

    window="calendar"   -> the 7 calendar days ending on as_of, valid days only (used by the app);
    window="last_valid" -> the last 7 valid days up to as_of (kept to test the rule's sensitivity).
    """
    if df.empty:
        return {"valid_days": 0}
    if as_of is None:
        as_of = df["date"].max().date()
    valid = df[df["valid"]]

    base = valid.head(THRESHOLDS["baseline_valid_days"])
    n = THRESHOLDS["window_days"]
    if window == "calendar":
        start = pd.Timestamp(as_of - timedelta(days=n - 1))
    else:
        recent = valid[valid["date"] <= pd.Timestamp(as_of)].tail(n)
        start = recent["date"].min() if len(recent) else pd.Timestamp(as_of)
    win_all = df[(df["date"] >= start) & (df["date"] <= pd.Timestamp(as_of))]
    win = win_all[win_all["valid"]]

    def iso(ts) -> Optional[str]:
        return None if ts is None or pd.isna(ts) else pd.Timestamp(ts).date().isoformat()

    base_med, win_med = _median(base["steps"]), _median(win["steps"])
    change = round((win_med - base_med) / base_med * 100, 1) if base_med and win_med is not None else None
    base_gait, win_gait = _median(base["gait_speed_m_s"]), _median(win["gait_speed_m_s"])
    gait_change = round(win_gait - base_gait, 3) if base_gait is not None and win_gait is not None else None
    return {
        "valid_days": int(len(valid)),
        "total_days": int(len(df)),
        "first_date": iso(df["date"].min()),
        "last_date": iso(df["date"].max()),
        "baseline": {
            "start": iso(base["date"].min()) if len(base) else None,
            "end": iso(base["date"].max()) if len(base) else None,
            "valid_days": int(len(base)),
            "median_steps": _median(base["steps"]),
            "median_gait_m_s": _median(base["gait_speed_m_s"]),
        },
        "window": {
            "start": start.date().isoformat(),
            "end": as_of.isoformat(),
            "mode": window,
            "calendar_days": (pd.Timestamp(as_of) - start).days + 1,
            "valid_days": int(len(win)),
            "median_steps": _median(win["steps"]),
            "median_gait_m_s": _median(win["gait_speed_m_s"]),
            "excluded": [
                {"date": iso(r.date), "status": r.status} for r in win_all[~win_all["valid"]].itertuples()
            ],
        },
        # Display only; rules.r3_mobility recomputes and adds its own data-quality checks.
        "steps_change_pct": change,
        "gait_change_m_s": gait_change,
        "not_worn_days": [iso(d) for d in df.loc[df["status"] == "not_worn", "date"]],
        "short_wear_days": [iso(d) for d in df.loc[df["status"] == "short_wear", "date"]],
        "events": [{"date": iso(r.date), "event": r.event} for r in df[df["event"] != ""].itertuples()],
    }


def daily_series(df: pd.DataFrame) -> list[dict]:
    """One row per calendar day. Values for days that are not valid are null so charts draw gaps."""
    out = []
    for r in df.itertuples():
        def val(x, digits=2):
            return None if pd.isna(x) else round(float(x), digits)

        ok = r.valid
        out.append({
            "date": r.date.date().isoformat(),
            "status": r.status,
            "worn_h": val(r.insole_worn_h, 1),
            "steps": val(r.steps, 0) if ok else None,
            "gait_speed_m_s": val(r.gait_speed_m_s) if ok else None,
            "steps_median_7d": val(r.steps_median_7d, 0),
            # Raw values from short-wear days: shown in the tooltip only, marked unreliable.
            "raw_steps": val(r.steps, 0),
            "raw_gait_speed_m_s": val(r.gait_speed_m_s),
            "walking_min": val(r.walking_min, 0),
            "avg_step_length_cm": val(r.avg_step_length_cm, 0),
            "event": r.event or None,
        })
    return out


# ---------- recovery trend since the last fall (display only, never used by the rules) ----------

TREND = {
    "min_weeks": 3,             # need at least 3 weekly medians for a slope
    "min_days_per_week": 3,     # a week counts if it has >= 3 valid days
    "steps_pct_per_week": 2.0,  # |slope| below 2% of baseline steps per week = "stalled"
    "gait_m_s_per_week": 0.005, # |slope| below 0.005 m/s per week = "stalled"
    "max_eta_weeks": 52,
}


def recovery_trend(df: pd.DataFrame, summary: dict, as_of: Optional[date]) -> dict:
    """Weekly medians since the most recent fall in the insole log, a straight-line slope for steps and
    gait, a status (recovering / stalled / declining) and an indicative date back to baseline."""
    as_of = as_of or (df["date"].max().date() if len(df) else None)
    falls = sorted(e["date"] for e in summary.get("events", [])
                   if "fall" in e["event"].lower() and as_of and e["date"] <= as_of.isoformat())
    if not falls:
        return {"status": "no_fall", "used_in_rules": False}
    fall = date.fromisoformat(falls[-1])
    base = summary["baseline"]
    base_ok = base["end"] is not None and base["end"] < fall.isoformat()
    after = df[(df["date"] > pd.Timestamp(fall)) & (df["date"] <= pd.Timestamp(as_of)) & df["valid"]].copy()
    after["week"] = (after["date"] - pd.Timestamp(fall)).dt.days.sub(1) // 7
    weeks = []
    for w, g in after.groupby("week"):
        if len(g) >= TREND["min_days_per_week"]:
            start = fall + timedelta(days=int(w) * 7 + 1)
            weeks.append({"week": int(w) + 1, "start": start.isoformat(), "end": (start + timedelta(days=6)).isoformat(),
                          "valid_days": int(len(g)), "median_steps": _median(g["steps"]),
                          "median_gait_m_s": _median(g["gait_speed_m_s"])})
    out: dict = {"fall_date": fall.isoformat(), "weeks": weeks, "used_in_rules": False,
                 "baseline_steps": base["median_steps"] if base_ok else None,
                 "baseline_gait_m_s": base["median_gait_m_s"] if base_ok else None}
    if len(weeks) < TREND["min_weeks"]:
        return {**out, "status": "not_enough_data",
                "caveat": f"Only {len(weeks)} week(s) with ≥{TREND['min_days_per_week']} valid days since the fall "
                          f"on {fall.isoformat()}; at least {TREND['min_weeks']} are needed for a trend."}

    import numpy as np  # pandas dependency, already installed
    x = np.array([w["week"] for w in weeks], dtype=float)
    steps_slope = float(np.polyfit(x, [w["median_steps"] for w in weeks], 1)[0])
    gait_slope = float(np.polyfit(x, [w["median_gait_m_s"] for w in weeks], 1)[0])
    ref = base["median_steps"] if base_ok else float(np.median([w["median_steps"] for w in weeks]))
    steps_pct = steps_slope / ref * 100
    up = steps_pct >= TREND["steps_pct_per_week"] or gait_slope >= TREND["gait_m_s_per_week"]
    down = steps_pct <= -TREND["steps_pct_per_week"] or gait_slope <= -TREND["gait_m_s_per_week"]
    status = "declining" if down else "recovering" if up else "stalled"

    def eta(current: float, target: Optional[float], slope: float) -> Optional[dict]:
        if target is None or status != "recovering":
            return None
        if current >= target:
            return {"weeks": 0, "date": weeks[-1]["end"], "reached": True}
        if slope <= 0:
            return None
        n = (target - current) / slope
        if n > TREND["max_eta_weeks"]:
            return {"weeks": None, "date": None, "reached": False, "beyond_a_year": True}
        return {"weeks": round(n, 1), "reached": False,
                "date": (date.fromisoformat(weeks[-1]["end"]) + timedelta(days=round(n * 7))).isoformat()}

    last = weeks[-1]
    return {
        **out, "status": status,
        "steps_slope_per_week": round(steps_slope, 1), "steps_slope_pct_per_week": round(steps_pct, 1),
        "gait_slope_m_s_per_week": round(gait_slope, 4),
        "eta_steps": eta(last["median_steps"], out["baseline_steps"], steps_slope),
        "eta_gait": eta(last["median_gait_m_s"], out["baseline_gait_m_s"], gait_slope),
        "caveat": f"Straight line through {len(weeks)} weekly medians since the fall on {fall.isoformat()}. "
                  "Indicative only: recovery is rarely a straight line. Not used by any rule or flag.",
    }
