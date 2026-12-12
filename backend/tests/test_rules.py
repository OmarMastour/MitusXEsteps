"""Rule tests: Hedi's expected results, a healthy patient, missing data and boundaries."""
from __future__ import annotations

import copy
from datetime import date, timedelta
from pathlib import Path

import pytest

import insole
from models import IntakeForm
from rules import evaluate_all, r1_weight_loss, r2_low_intake, r3_mobility
from seed import HEDI_FORM

CSV = Path(__file__).resolve().parents[2] / "input" / "hedi_daily_steps.csv"


@pytest.fixture
def hedi() -> IntakeForm:
    return IntakeForm.model_validate(HEDI_FORM)


@pytest.fixture
def hedi_insole(hedi) -> dict:
    return insole.summarise(insole.load_csv(CSV), hedi.patient.visit_date)


def form_with(**changes) -> IntakeForm:
    """Hedi's form with some fields replaced, e.g. form_with(body__weight_kg=None)."""
    data = copy.deepcopy(HEDI_FORM)
    for key, value in changes.items():
        *path, leaf = key.split("__")
        node = data
        for p in path:
            node = node[p]
        node[leaf] = value
    return IntakeForm.model_validate(data)


HEALTHY = {
    "patient": {"full_name": "Test Healthy", "date_of_birth": "1960-01-01", "visit_date": "2026-11-25"},
    "body": {"height_cm": 170, "weight_kg": 70, "weight_6m_ago_kg": 70.5, "unplanned_weight_loss": False},
    "eating": {"meals_per_day": 3, "appetite": "normal",
               "protein_per_week": {"eggs": 4, "meat": 3, "fish": 2, "legumes": 2}, "chewing_problems": False},
    "activity": {"fall_last_6m": False, "uses_smart_insole": True},
}


def write_csv(tmp_path: Path, days: list[tuple[float, float | None, float | None, str]], start=date(2026, 9, 1)) -> Path:
    """days: (worn_h, steps, gait, event) per calendar day."""
    lines = ["date,insole_worn_h,steps,walking_min,avg_step_length_cm,gait_speed_m_s,event"]
    for i, (worn, steps, gait, event) in enumerate(days):
        d = (start + timedelta(days=i)).isoformat()
        if worn == 0:
            lines.append(f"{d},0,,,,,{event or 'Insole not worn'}")
        else:
            lines.append(f"{d},{worn},{steps},{int(steps / 100)},58,{gait},{event}")
    p = tmp_path / "insole.csv"
    p.write_text("\n".join(lines))
    return p


# ---------- Hedi (expected results from the brief, checked against the data) ----------

def test_hedi_r1_fires_minus_8_1_pct(hedi):
    f = r1_weight_loss(hedi)
    assert f is not None and f.level == "review" and f.source == "form"
    assert f.evidence["weight_6m_ago_source"] == "patient-recalled (form)"
    assert f.evidence["change_pct"] == -8.1
    assert f.evidence["change_kg"] == -6
    assert "-8.1%" in f.reason


def test_hedi_r2_all_four_criteria(hedi):
    f = r2_low_intake(hedi)
    assert f is not None and f.level == "review"
    assert f.evidence["criteria_met"] == 4
    assert all(f.evidence["criteria"].values())
    assert f.evidence["protein_total_per_week"] == 6


def test_hedi_insole_summary(hedi_insole):
    base, win = hedi_insole["baseline"], hedi_insole["window"]
    # Baseline = first 28 valid days = all of September except the 2 days not worn.
    assert (base["start"], base["end"], base["valid_days"]) == ("2026-09-01", "2026-09-30", 28)
    assert base["median_steps"] == 4614.5
    # Window = 7 calendar days ending on the visit date; 23 Nov not worn -> 6 valid days.
    assert (win["start"], win["end"], win["valid_days"]) == ("2026-11-19", "2026-11-25", 6)
    assert win["median_steps"] == 3052
    assert win["median_gait_m_s"] == pytest.approx(0.825)
    assert {"date": "2026-11-23", "status": "not_worn"} in win["excluded"]


def test_hedi_r3_fires_on_gait_drop_and_steps_and_is_strong_after_fall(hedi, hedi_insole):
    f = r3_mobility(hedi, hedi_insole)
    assert f is not None
    assert f.evidence["gait_change_m_s"] == -0.205         # 1.03 -> 0.825 m/s
    assert f.evidence["gait_drop_criterion_met"] is True   # >= 0.10 m/s below baseline
    assert f.evidence["steps_change_pct"] == -33.9         # (3052 - 4614.5) / 4614.5
    assert f.evidence["steps_criterion_met"] is True
    assert f.evidence["gait_criterion_met"] is False       # 0.825 > 0.8 (EWGSOP2)
    assert f.level == "strong"                             # raised by the fall
    assert any("2026-10-01" in s for s in f.evidence["recent_fall"])
    assert "1.03 → 0.825 m/s (−0.205 m/s" in f.reason


# The three median windows compared in DECISIONS.md: R3 must fire under each of them.
@pytest.mark.parametrize("mode,as_of,steps_pct,steps_met,gait_delta", [
    ("calendar", "2026-11-25", -33.9, True, -0.205),     # chosen: 7 calendar days to the visit
    ("last_valid", "2026-11-25", -29.3, False, -0.2),    # last 7 valid days to the visit
    ("last_valid", "2026-11-29", -26.6, False, -0.21),   # last 7 valid days to the end of the data
])
def test_hedi_r3_fires_under_every_window(hedi, mode, as_of, steps_pct, steps_met, gait_delta):
    summary = insole.summarise(insole.load_csv(CSV), date.fromisoformat(as_of), window=mode)
    f = r3_mobility(hedi, summary)
    assert f is not None and f.level == "strong"
    assert f.evidence["steps_change_pct"] == steps_pct
    assert f.evidence["steps_criterion_met"] is steps_met
    assert f.evidence["gait_change_m_s"] == gait_delta
    assert f.evidence["gait_drop_criterion_met"] is True


def test_short_wear_and_missing_days_are_not_zero():
    df = insole.load_csv(CSV)
    not_worn = df[df["date"] == "2026-09-13"].iloc[0]
    short = df[df["date"] == "2026-10-07"].iloc[0]
    assert not_worn["status"] == "not_worn" and not_worn["steps"] != not_worn["steps"]  # NaN
    assert short["status"] == "short_wear" and not short["valid"]
    series = {r["date"]: r for r in insole.daily_series(df)}
    assert series["2026-09-13"]["steps"] is None
    assert series["2026-10-07"]["steps"] is None and series["2026-10-07"]["raw_steps"] == 321


# ---------- Healthy patient ----------

def test_healthy_patient_no_flags(tmp_path):
    form = IntakeForm.model_validate(HEALTHY)
    csv = write_csv(tmp_path, [(12, 5000, 1.1, "")] * 86)  # 1 Sep -> 25 Nov, steady
    summary = insole.summarise(insole.load_csv(csv), form.patient.visit_date)
    assert evaluate_all(form, summary) == {"R1": None, "R2": None, "R3": None}


# ---------- Missing data: never silent ----------

def test_missing_insole_data_says_not_enough_data(hedi):
    f = r3_mobility(hedi, None)
    assert f.level == "insufficient_data" and "Not enough data" in f.reason


def test_insole_mostly_not_worn_in_window(hedi, tmp_path):
    days = [(12, 5000, 1.0, "")] * 80 + [(0, None, None, "")] * 4 + [(3, 300, 0.7, "Short wear day")] * 2
    summary = insole.summarise(insole.load_csv(write_csv(tmp_path, days)), hedi.patient.visit_date)
    f = r3_mobility(hedi, summary)
    assert f.level == "insufficient_data"
    assert "valid insole day" in f.reason


def test_no_baseline_and_normal_gait_is_insufficient(tmp_path):
    form = IntakeForm.model_validate(HEALTHY)
    csv = write_csv(tmp_path, [(12, 5000, 1.1, "")] * 10, start=date(2026, 11, 16))
    summary = insole.summarise(insole.load_csv(csv), form.patient.visit_date)
    f = r3_mobility(form, summary)
    assert f.level == "insufficient_data" and "baseline" in f.reason


def test_no_baseline_but_slow_gait_still_fires(tmp_path):
    form = IntakeForm.model_validate(HEALTHY)
    csv = write_csv(tmp_path, [(12, 2000, 0.7, "")] * 10, start=date(2026, 11, 16))
    f = r3_mobility(form, insole.summarise(insole.load_csv(csv), form.patient.visit_date))
    assert f.level == "review" and f.evidence["gait_criterion_met"] is True


def test_missing_weight_is_insufficient():
    f = r1_weight_loss(form_with(body__weight_6m_ago_kg=None))
    assert f.level == "insufficient_data" and "weight 6 months ago" in f.reason


def test_r2_partial_answers():
    # 1 criterion true (meals) + 3 unknown -> cannot rule out -> not enough data
    f = r2_low_intake(IntakeForm.model_validate({"eating": {"meals_per_day": 2}}))
    assert f.level == "insufficient_data"
    # Protein partly answered but already >=7 -> that criterion is known false
    f = r2_low_intake(IntakeForm.model_validate({"eating": {
        "meals_per_day": 3, "appetite": "normal", "chewing_problems": False,
        "protein_per_week": {"eggs": 7}}}))
    assert f is None


def test_empty_form_every_rule_speaks():
    results = evaluate_all(IntakeForm(), None)
    assert all(f is not None and f.level == "insufficient_data" for f in results.values())


# ---------- Boundaries ----------

@pytest.mark.parametrize("now,ticked,expected", [
    (95, False, None),        # exactly 5%, not ticked -> no flag (">5%")
    (95, True, "review"),     # exactly 5%, ticked -> review ("ticked and >=5%")
    (94.9, False, "review"),  # 5.1%
    (90, False, "review"),    # exactly 10% -> review, strong needs >10%
    (89.9, False, "strong"),
    (102, True, None),        # weight gain
])
def test_r1_boundaries(now, ticked, expected):
    f = r1_weight_loss(form_with(body__weight_kg=now, body__weight_6m_ago_kg=100, body__unplanned_weight_loss=ticked))
    assert (f.level if f else None) == expected


def test_r3_gait_cutoff_is_inclusive(tmp_path):
    form = IntakeForm.model_validate(HEALTHY)
    days = [(12, 5000, 1.0, "")] * 79 + [(12, 5000, 0.8, "")] * 7
    f = r3_mobility(form, insole.summarise(insole.load_csv(write_csv(tmp_path, days)), form.patient.visit_date))
    assert f is not None and f.evidence["gait_criterion_met"] is True and f.level == "review"


@pytest.mark.parametrize("window_gait,fires", [(0.9, True), (0.91, False)])
def test_r3_gait_drop_boundary(tmp_path, window_gait, fires):
    """Baseline 1.0 m/s; a drop of exactly 0.10 m/s fires, 0.09 does not. Steps unchanged."""
    form = IntakeForm.model_validate(HEALTHY)
    days = [(12, 5000, 1.0, "")] * 79 + [(12, 5000, window_gait, "")] * 7
    f = r3_mobility(form, insole.summarise(insole.load_csv(write_csv(tmp_path, days)), form.patient.visit_date))
    assert (f is not None) is fires
    if fires:
        assert f.evidence["gait_drop_criterion_met"] is True and f.evidence["steps_criterion_met"] is False


def test_form_rejects_future_dates_and_bad_ranges():
    with pytest.raises(ValueError):
        IntakeForm.model_validate({"patient": {"visit_date": (date.today() + timedelta(days=1)).isoformat()}})
    with pytest.raises(ValueError):
        IntakeForm.model_validate({"body": {"height_cm": 17}})
