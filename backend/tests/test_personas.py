"""The 5 synthetic personas (fictional data) as rule fixtures: one test per persona,
plus determinism of the generated CSVs and the triage roster order."""
from __future__ import annotations

import hashlib
import importlib
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

import insole
import personas
import rules
from models import IntakeForm

ROOT = Path(__file__).resolve().parents[2]


def evaluate(pid: str):
    p = personas.BY_ID[pid]
    form = IntakeForm.model_validate(p["form"])
    summary = insole.summarise(insole.load_csv(ROOT / personas.csv_relpath(pid)), form.patient.visit_date)
    return rules.evaluate_all(form, summary), summary


def levels(flags) -> dict:
    return {k: (v.level if v else None) for k, v in flags.items()}


def test_persona_1_healthy_has_no_flags():
    flags, s = evaluate("ZFC-0521")
    assert levels(flags) == {"R1": None, "R2": None, "R3": None}
    assert s["window"]["valid_days"] >= rules.THRESHOLDS["min_valid_days_in_window"]


def test_persona_2_borderline_is_near_but_under_every_threshold():
    flags, s = evaluate("ZFC-0533")
    assert levels(flags) == {"R1": None, "R2": None, "R3": None}
    # By design, just under R1 (box ticked, but -4.8% < 5%) and under both R3 baseline criteria.
    form = IntakeForm.model_validate(personas.BY_ID["ZFC-0533"]["form"])
    assert form.body.unplanned_weight_loss is True
    assert round((form.body.weight_kg - form.body.weight_6m_ago_kg) / form.body.weight_6m_ago_kg * 100, 1) == -4.8
    assert s["steps_change_pct"] == -25.0          # threshold -30%
    assert s["gait_change_m_s"] == pytest.approx(-0.08, abs=0.005)   # threshold -0.10 m/s
    assert s["window"]["median_gait_m_s"] > rules.THRESHOLDS["gait_speed_m_s"]


def test_persona_3_low_intake_without_weight_loss_fires_r2_only():
    flags, _ = evaluate("ZFC-0548")
    assert levels(flags) == {"R1": None, "R2": "review", "R3": None}
    assert flags["R2"].evidence["criteria_met"] == 3   # 2 meals, appetite less, 4 protein servings/week


def test_persona_4_insole_rarely_worn_gives_not_enough_data():
    flags, s = evaluate("ZFC-0552")
    assert levels(flags) == {"R1": None, "R2": None, "R3": "insufficient_data"}
    assert s["window"]["valid_days"] == 2
    assert flags["R3"].reason.startswith("Not enough data: only 2 valid insole day(s)")


def test_persona_5_frail_two_falls_fires_everything():
    flags, s = evaluate("ZFC-0569")
    assert levels(flags) == {"R1": "strong", "R2": "review", "R3": "strong"}
    assert flags["R1"].evidence["change_pct"] == -11.8
    assert flags["R2"].evidence["criteria_met"] == 4
    falls = [e for e in s["events"] if "fall" in e["event"].lower()]
    assert [e["date"] for e in falls] == ["2026-10-14", "2026-11-12"]
    assert all(flags["R3"].evidence[k] for k in ("gait_drop_criterion_met", "steps_criterion_met", "gait_criterion_met"))


def test_every_persona_matches_its_declared_expectation():
    for p in personas.PERSONAS:
        assert levels(evaluate(p["id"])[0]) == p["expected"], p["id"]


def test_synthetic_csvs_are_deterministic_and_outside_input(tmp_path):
    written = personas.write_all(tmp_path)
    for path in written:
        committed = ROOT / "data" / "synthetic" / path.name
        assert hashlib.sha256(path.read_bytes()).hexdigest() == hashlib.sha256(committed.read_bytes()).hexdigest()
        assert "input" not in Path(personas.csv_relpath(path.name.split("_")[0])).parts
    # Same columns as the given file
    assert written[0].read_text(encoding="utf-8").splitlines()[0] == \
        (ROOT / "input" / "hedi_daily_steps.csv").read_text(encoding="utf-8").splitlines()[0]


@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setenv("MITUS_DB", str(tmp_path / "test.db"))
    import db
    importlib.reload(db)
    import main
    importlib.reload(main)
    import seed
    importlib.reload(seed)
    seed.seed()
    return TestClient(main.app)


def test_roster_sorted_by_severity_then_recency_and_labelled(client):
    rows = client.get("/roster").json()
    assert [r["id"] for r in rows] == ["ZFC-0569", "ZFC-0417", "ZFC-0548", "ZFC-0552", "ZFC-0521", "ZFC-0533"]
    by_id = {r["id"]: r for r in rows}
    assert all(r["synthetic"] and r["label"] == "Synthetic persona – fictional data"
               for pid, r in by_id.items() if pid != "ZFC-0417")
    assert by_id["ZFC-0417"]["synthetic"] is False
    assert by_id["ZFC-0417"]["falls"] == ["2026-10-01"]
    assert len(by_id["ZFC-0417"]["steps_series"]) == 90
    assert 1 <= len(by_id["ZFC-0569"]["chips"]) <= 4
    # Hedi's profile holds only facts from the inputs: no invented goals or worries.
    prof = client.get("/patients/ZFC-0417/profile").json()
    assert prof["goals"] is None and prof["worries"] is None and prof["background"] is None
