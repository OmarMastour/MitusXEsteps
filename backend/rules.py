"""Flag rules: pure, deterministic functions. No API, DB or UI code here.

Each rule returns a Flag (fired, or "not enough data") or None (checked, not fired).
A rule never fails silently: if it cannot decide, it says so.
The app only *suggests*; the dietitian decides.
"""
from __future__ import annotations

from datetime import date
from typing import Any, Optional

from models import Flag, IntakeForm

# All thresholds in one place. None of them is validated for this clinic.
THRESHOLDS: dict[str, Any] = {
    # GLIM 2019 phenotypic criterion and MUST step 2: >5% unplanned loss in 6 months
    "weight_loss_pct_review": 5.0,
    # GLIM 2019 severe malnutrition: >10% in 6 months
    "weight_loss_pct_strong": 10.0,
    # MNA-SF item A (decline in food intake) and MNA full form item J (number of full meals: 1-2 = lower score)
    "max_meals_per_day_low": 2,
    # MNA full form item K (protein markers); roughly one protein serving a day.
    # ESPEN geriatric guideline (Volkert 2019) aims for >=1 g/kg/day in older adults.
    "min_protein_servings_per_week": 7,
    # R2 fires when at least this many intake items are positive (MNA-style screening)
    "min_intake_criteria": 2,
    # PRIMARY gait criterion. Perera et al. 2006 (J Am Geriatr Soc): a 0.10 m/s change in gait
    # speed is a substantial meaningful change. Compared with the patient's own insole baseline,
    # so the free-living measurement is compared with itself.
    "gait_drop_m_s": 0.10,
    # SECONDARY gait criterion. EWGSOP2 (Cruz-Jentoft 2019): gait speed <=0.8 m/s = low physical
    # performance. NOTE: that cut-off is for a standardised 4 m walk test, not free-living insole
    # speed (usually slower and noisier), so it is kept as a supporting criterion only.
    "gait_speed_m_s": 0.8,
    # Clinic heuristic, NOT from a guideline: >=30% drop in steps vs the patient's own baseline
    "steps_drop_pct": 30.0,
    # Insole data quality: a day counts only if the insole was worn this long
    "min_wear_hours": 8.0,
    # Baseline = first N valid days (here: the September month)
    "baseline_valid_days": 28,
    # Recent window = 7 calendar days ending on the visit date ...
    "window_days": 7,
    # ... with at least this many valid days, otherwise "not enough data"
    "min_valid_days_in_window": 4,
    # GLIM / MNA look back 6 months for weight loss and falls
    "fall_lookback_days": 183,
    # "Near threshold" = a value within this distance of a cut-off, on either side. DISPLAY ONLY:
    # it never fires, blocks or changes a flag. Chosen as roughly 1/5 to 1/3 of each cut-off, so
    # that ordinary week-to-week noise (or a 1 kg scale difference) could tip the result.
    "near": {
        "weight_loss_pct": 1.0,      # percentage points (5% cut-off: 4.0-6.0% is "near")
        "steps_drop_pct": 5.0,       # percentage points (-30% cut-off: -25% to -35%)
        "gait_drop_m_s": 0.03,       # m/s (-0.10 cut-off: -0.07 to -0.13)
        "gait_speed_m_s": 0.05,      # m/s (0.8 cut-off: 0.75-0.85)
        "protein_servings": 1,       # servings/week (7 cut-off: 6-8)
        "intake_criteria": 1,        # one criterion away from the 2 needed
    },
}

RULE_TITLES = {
    "R1": "Unplanned weight loss",
    "R2": "Low intake risk",
    "R3": "Mobility decline (insole)",
}


def _n(x: float) -> str:
    """Exact, readable number: 4614.5 -> '4,614.5', 3052.0 -> '3,052', 0.825 -> '0.825'."""
    return f"{x:,.3f}".rstrip("0").rstrip(".")


def _signed(x: float, digits: int) -> str:
    """Signed number with a typographic minus: -0.205 -> '−0.205', 3.0 -> '+3.0'."""
    return f"{x:+.{digits}f}".replace("-", "−")


def _insufficient(rule_id: str, what: str, source: str, evidence: Optional[dict] = None) -> Flag:
    return Flag(rule_id, "insufficient_data", f"Not enough data: {what}.", evidence or {}, source)


# ---------- R1 ----------

def r1_weight_loss(form: IntakeForm) -> Optional[Flag]:
    """GLIM / MUST: weight loss >5% in 6 months (strong if >10%),
    or the 'unplanned weight loss' box is ticked and the loss is >=5%."""
    now, before = form.body.weight_kg, form.body.weight_6m_ago_kg
    if now is None or before is None:
        missing = [n for n, v in (("weight today", now), ("weight 6 months ago", before)) if v is None]
        return _insufficient("R1", " and ".join(missing) + " missing on the form", "form")

    change_pct = round((now - before) / before * 100, 1)
    loss_pct = -change_pct
    ticked = form.body.unplanned_weight_loss is True
    evidence = {
        "weight_today_kg": now,
        "weight_6m_ago_kg": before,
        # Nobody weighed the patient 6 months ago in this clinic: the value is what the patient recalls.
        "weight_6m_ago_source": "patient-recalled (form)",
        "change_kg": round(now - before, 1),
        "change_pct": change_pct,
        "unplanned_box_ticked": form.body.unplanned_weight_loss,
    }

    if loss_pct > THRESHOLDS["weight_loss_pct_strong"]:
        level = "strong"
    elif loss_pct > THRESHOLDS["weight_loss_pct_review"]:
        level = "review"
    elif ticked and loss_pct >= THRESHOLDS["weight_loss_pct_review"]:
        level = "review"
    else:
        return None

    reason = (
        f"Weight went from {before:g} kg (patient-recalled, 6 months ago) to {now:g} kg today ({change_pct:+.1f}%)"
        f"{'; unplanned weight loss ticked on the form' if ticked else ''}. "
        f"Threshold: >{THRESHOLDS['weight_loss_pct_review']:g}% "
        f"(>{THRESHOLDS['weight_loss_pct_strong']:g}% = strong)."
    )
    return Flag("R1", level, reason, evidence, "form")


# ---------- R2 ----------

def _protein_total(form: IntakeForm) -> tuple[Optional[int], dict]:
    p = form.eating.protein_per_week
    parts = {"eggs": p.eggs, "meat": p.meat, "fish": p.fish, "legumes": p.legumes}
    known = sum(v for v in parts.values() if v is not None)
    if all(v is not None for v in parts.values()):
        return known, parts
    # Partial answers: already enough protein from the known items -> criterion is false.
    if known >= THRESHOLDS["min_protein_servings_per_week"]:
        return known, parts
    return None, parts


def r2_low_intake(form: IntakeForm) -> Optional[Flag]:
    """MNA-style intake items; fires when >=2 are true."""
    e = form.eating
    protein, parts = _protein_total(form)
    criteria: dict[str, Optional[bool]] = {
        "meals_per_day_le_2": None if e.meals_per_day is None
        else e.meals_per_day <= THRESHOLDS["max_meals_per_day_low"],
        "appetite_less_than_before": None if e.appetite is None else e.appetite == "less",
        "protein_lt_7_per_week": None if protein is None
        else protein < THRESHOLDS["min_protein_servings_per_week"],
        "chewing_problems": e.chewing_problems,
    }
    n_true = sum(v is True for v in criteria.values())
    n_unknown = sum(v is None for v in criteria.values())
    need = THRESHOLDS["min_intake_criteria"]
    evidence = {
        "meals_per_day": e.meals_per_day,
        "appetite": e.appetite,
        "protein_per_week": parts,
        "protein_total_per_week": protein,
        "chewing_problems": e.chewing_problems,
        "chewing_details": e.chewing_details,
        "criteria": criteria,
        "criteria_met": n_true,
    }

    if n_true >= need:
        labels = {
            "meals_per_day_le_2": f"{e.meals_per_day} meals/day (≤{THRESHOLDS['max_meals_per_day_low']})",
            "appetite_less_than_before": "appetite less than before",
            "protein_lt_7_per_week": f"{protein} protein servings/week (<{THRESHOLDS['min_protein_servings_per_week']})",
            "chewing_problems": "chewing problems" + (f" (\"{e.chewing_details}\")" if e.chewing_details else ""),
        }
        met = [labels[k] for k, v in criteria.items() if v]
        reason = f"{n_true} of 4 intake criteria met (≥{need} needed): " + "; ".join(met) + "."
        return Flag("R2", "review", reason, evidence, "form")

    if n_true + n_unknown >= need:
        missing = [k for k, v in criteria.items() if v is None]
        return _insufficient(
            "R2", f"{n_true} of 4 criteria met, {len(missing)} unanswered ({', '.join(missing)})", "form", evidence
        )
    return None


# ---------- R3 ----------

def _recent_fall(form: IntakeForm, insole: Optional[dict], as_of: Optional[date]) -> tuple[bool, list[str]]:
    sources = []
    if form.activity.fall_last_6m:
        n = form.activity.fall_count
        sources.append(f"form: fall in last 6 months{f' ({n}×)' if n else ''}")
    if insole and as_of:
        for ev in insole.get("events", []):
            d = date.fromisoformat(ev["date"])
            if "fall" in ev["event"].lower() and 0 <= (as_of - d).days <= THRESHOLDS["fall_lookback_days"]:
                sources.append(f"insole log: {ev['date']} \"{ev['event']}\"")
    return bool(sources), sources


def r3_mobility(form: IntakeForm, insole: Optional[dict]) -> Optional[Flag]:
    """Fires if ANY of: (a) median gait speed >=0.10 m/s below the patient's baseline,
    (b) median steps >=30% below baseline, (c) median gait speed <=0.8 m/s (EWGSOP2).
    `insole` is the output of insole.summarise(); None means no insole data at all."""
    if not insole or insole.get("valid_days", 0) == 0:
        return _insufficient("R3", "no usable insole data (no day worn ≥8 h)", "insole")

    t = THRESHOLDS
    base, win = insole["baseline"], insole["window"]
    as_of = date.fromisoformat(win["end"])
    evidence: dict[str, Any] = {
        "window": f"{win['start']} → {win['end']}",
        "valid_days_in_window": win["valid_days"],
        "window_median_gait_m_s": win["median_gait_m_s"],
        "window_median_steps": win["median_steps"],
        "baseline": f"{base['start']} → {base['end']}" if base["start"] else None,
        "baseline_valid_days": base["valid_days"],
        "baseline_median_steps": base["median_steps"],
        "baseline_median_gait_m_s": base["median_gait_m_s"],
    }

    if win["valid_days"] < t["min_valid_days_in_window"]:
        return _insufficient(
            "R3",
            f"only {win['valid_days']} valid insole day(s) in {win['start']} → {win['end']} "
            f"(need {t['min_valid_days_in_window']})",
            "insole", evidence,
        )

    baseline_ok = (
        base["valid_days"] >= t["baseline_valid_days"]
        and base["end"] is not None
        and base["end"] < win["start"]
    )
    gait_delta = steps_pct = None
    if baseline_ok:
        gait_delta = round(win["median_gait_m_s"] - base["median_gait_m_s"], 3)
        steps_pct = round((win["median_steps"] - base["median_steps"]) / base["median_steps"] * 100, 1)
    gait_drop = gait_delta is not None and gait_delta <= -t["gait_drop_m_s"]
    steps_low = steps_pct is not None and steps_pct <= -t["steps_drop_pct"]
    gait_low = win["median_gait_m_s"] <= t["gait_speed_m_s"]
    evidence.update({
        "gait_change_m_s": gait_delta,
        "steps_change_pct": steps_pct,
        "gait_drop_criterion_met": gait_drop if baseline_ok else None,
        "steps_criterion_met": steps_low if baseline_ok else None,
        "gait_criterion_met": gait_low,
    })

    if not (gait_drop or steps_low or gait_low):
        if not baseline_ok:
            return _insufficient(
                "R3",
                f"gait speed is above {t['gait_speed_m_s']} m/s, but there is no baseline of "
                f"{t['baseline_valid_days']} valid days before the window to compare gait and steps against",
                "insole", evidence,
            )
        return None

    # One line per criterion, with the numbers, whether met or not.
    met, not_met = [], []
    if baseline_ok:
        (met if gait_drop else not_met).append(
            f"gait speed {_n(base['median_gait_m_s'])} → {_n(win['median_gait_m_s'])} m/s "
            f"({_signed(gait_delta, 3)} m/s; threshold −{t['gait_drop_m_s']:.2f})"
        )
        (met if steps_low else not_met).append(
            f"steps {_n(base['median_steps'])} → {_n(win['median_steps'])}/day "
            f"({_signed(steps_pct, 1)}%; threshold −{t['steps_drop_pct']:g}%)"
        )
    (met if gait_low else not_met).append(
        f"gait speed {_n(win['median_gait_m_s'])} m/s vs EWGSOP2 cut-off ≤{t['gait_speed_m_s']} m/s"
    )
    reason = (
        f"Median of {win['start']} → {win['end']} ({win['valid_days']} valid days)"
        + (f" vs baseline {base['start']} → {base['end']}" if baseline_ok else "")
        + ". Met: " + "; ".join(met) + "."
        + (" Not met: " + "; ".join(not_met) + "." if not_met else "")
    )
    fell, fall_sources = _recent_fall(form, insole, as_of)
    evidence["recent_fall"] = fall_sources or None
    if fell:
        reason += " Level raised: fall in the last 6 months."
    return Flag("R3", "strong" if fell else "review", reason, evidence, "insole + form" if fell else "insole")


# ---------- near-threshold margins (display only) ----------

def _margin(rule_id: str, key: str, label: str, value: Optional[float], threshold: float, unit: str,
            met_if: str, near: float, digits: int) -> Optional[dict]:
    """met_if says which side of the threshold meets the criterion: le, lt, ge or gt."""
    if value is None:
        return None
    met = {"le": value <= threshold, "lt": value < threshold, "ge": value >= threshold, "gt": value > threshold}[met_if]
    dist = round(abs(value - threshold), digits)
    signed = unit in ("%", "m/s change")
    suffix = {"%": "%", "m/s change": " m/s", "m/s": " m/s", "servings/week": " servings/week", "criteria": " of 4"}[unit]
    dist_unit = {"%": " pts", "m/s change": " m/s", "m/s": " m/s", "servings/week": "", "criteria": ""}[unit]

    def num(x: float, d: int) -> str:
        return (f"{x:+.{d}f}" if signed else _n(x) if d else f"{x:.0f}").replace("-", "−")

    thr = f"{threshold:+.2f}".replace("-", "−") if unit == "m/s change" else f"{threshold:.2f}" if unit == "m/s" \
        else num(threshold, 0)
    text = (f"{label} {num(value, digits)}{suffix} (threshold {thr}{suffix if unit != 'criteria' else ''}, "
            + (f"margin {dist:.{digits}f}{dist_unit})" if met else f"{dist:.{digits}f}{dist_unit} short)"))
    return {"rule_id": rule_id, "key": key, "label": label, "value": value, "threshold": threshold, "unit": unit,
            "met": met, "distance": dist, "near": dist <= near + 1e-9, "text": text}


def margins(form: IntakeForm, insole: Optional[dict]) -> dict[str, list[dict]]:
    """How far each criterion is from its cut-off, fired or not. Never feeds a flag."""
    t, nr = THRESHOLDS, THRESHOLDS["near"]
    out: dict[str, list[dict]] = {"R1": [], "R2": [], "R3": []}
    now, before = form.body.weight_kg, form.body.weight_6m_ago_kg
    if now is not None and before:
        change = round((now - before) / before * 100, 1)
        out["R1"].append(_margin("R1", "weight_change_pct", "weight change", change, -t["weight_loss_pct_review"],
                                 "%", "lt", nr["weight_loss_pct"], 1))
    protein, _ = _protein_total(form)
    if protein is not None:
        out["R2"].append(_margin("R2", "protein", "protein", protein, t["min_protein_servings_per_week"],
                                 "servings/week", "lt", nr["protein_servings"], 0))
    r2 = r2_low_intake(form)
    n_true = r2.evidence["criteria_met"] if r2 and r2.evidence else sum(
        v is True for v in (
            None if form.eating.meals_per_day is None else form.eating.meals_per_day <= t["max_meals_per_day_low"],
            None if form.eating.appetite is None else form.eating.appetite == "less",
            None if protein is None else protein < t["min_protein_servings_per_week"],
            form.eating.chewing_problems))
    out["R2"].append(_margin("R2", "intake_criteria", "intake criteria met", n_true, t["min_intake_criteria"],
                             "criteria", "ge", nr["intake_criteria"], 0))
    if insole and insole.get("valid_days"):
        base, win = insole["baseline"], insole["window"]
        if win["valid_days"] >= t["min_valid_days_in_window"]:
            ok = base["valid_days"] >= t["baseline_valid_days"] and base["end"] is not None and base["end"] < win["start"]
            if ok:
                out["R3"].append(_margin("R3", "gait_drop", "gait speed change",
                                         round(win["median_gait_m_s"] - base["median_gait_m_s"], 3), -t["gait_drop_m_s"],
                                         "m/s change", "le", nr["gait_drop_m_s"], 3))
                out["R3"].append(_margin("R3", "steps_drop", "steps",
                                         round((win["median_steps"] - base["median_steps"]) / base["median_steps"] * 100, 1),
                                         -t["steps_drop_pct"], "%", "le", nr["steps_drop_pct"], 1))
            out["R3"].append(_margin("R3", "gait_speed", "gait speed", win["median_gait_m_s"], t["gait_speed_m_s"],
                                     "m/s", "le", nr["gait_speed_m_s"], 3))
    return {k: [m for m in v if m] for k, v in out.items()}


def evaluate_all(form: IntakeForm, insole: Optional[dict]) -> dict[str, Optional[Flag]]:
    return {
        "R1": r1_weight_loss(form),
        "R2": r2_low_intake(form),
        "R3": r3_mobility(form, insole),
    }
