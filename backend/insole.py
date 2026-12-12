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
