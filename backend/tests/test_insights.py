"""Part D helpers: near-threshold margins, recovery trend, protein gap, patient handout.
All are display-only: none of them may change a flag."""
from __future__ import annotations

import importlib
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

import insole
import nutrition
import personas
import rules
import seed
from models import IntakeForm

ROOT = Path(__file__).resolve().parents[2]
HEDI_CSV = ROOT / "input" / "hedi_daily_steps.csv"


def hedi():
    form = IntakeForm.model_validate(seed.HEDI_FORM)
    df = insole.load_csv(HEDI_CSV)
    return form, df, insole.summarise(df, form.patient.visit_date)


def by_key(ms, key):
    return next(m for m in ms if m["key"] == key)


def test_near_threshold_hedi_steps_margin_matches_the_brief():
    form, _, s = hedi()
    m = rules.margins(form, s)
    steps = by_key(m["R3"], "steps_drop")
    assert steps["text"] == "steps −33.9% (threshold −30%, margin 3.9 pts)"
    assert steps["met"] and steps["near"]
    gait_abs = by_key(m["R3"], "gait_speed")
    assert not gait_abs["met"] and gait_abs["near"] and gait_abs["distance"] == 0.025
    assert not by_key(m["R3"], "gait_drop")["near"]          # 0.105 m/s past the cut-off


def test_near_threshold_borderline_persona_is_flagged_near_but_not_fired():
    p = personas.BY_ID["ZFC-0533"]
    form = IntakeForm.model_validate(p["form"])
    s = insole.summarise(insole.load_csv(ROOT / personas.csv_relpath(p["id"])), form.patient.visit_date)
    m = rules.margins(form, s)
    r1 = by_key(m["R1"], "weight_change_pct")
    assert r1["text"] == "weight change −4.8% (threshold −5%, 0.2 pts short)" and r1["near"] and not r1["met"]
    assert by_key(m["R3"], "steps_drop")["near"] and by_key(m["R3"], "gait_drop")["near"]
    assert all(v is None for v in rules.evaluate_all(form, s).values())   # margins never fire anything


def test_near_threshold_definition_is_documented_in_thresholds():
    assert set(rules.THRESHOLDS["near"]) >= {"weight_loss_pct", "steps_drop_pct", "gait_drop_m_s", "gait_speed_m_s"}


def test_recovery_trend_hedi_recovering_with_indicative_eta_and_no_effect_on_rules():
    form, df, s = hedi()
    before = {k: v.level if v else None for k, v in rules.evaluate_all(form, s).items()}
    t = insole.recovery_trend(df, s, form.patient.visit_date)
    assert t["fall_date"] == "2026-10-01" and t["status"] == "recovering"
    assert t["steps_slope_per_week"] > 0 and t["gait_slope_m_s_per_week"] > 0
    assert t["eta_steps"]["date"] > "2026-11-25" and "Indicative only" in t["caveat"]
    assert t["used_in_rules"] is False
    assert {k: v.level if v else None for k, v in rules.evaluate_all(form, s).items()} == before


def test_recovery_trend_needs_three_weeks_and_a_fall():
    p = personas.BY_ID["ZFC-0569"]   # second fall 12 Nov, visit 28 Nov: only 2 weeks
    form = IntakeForm.model_validate(p["form"])
    df = insole.load_csv(ROOT / personas.csv_relpath(p["id"]))
    assert insole.recovery_trend(df, insole.summarise(df, form.patient.visit_date), form.patient.visit_date)["status"] == "not_enough_data"
    p = personas.BY_ID["ZFC-0521"]
    form = IntakeForm.model_validate(p["form"])
    df = insole.load_csv(ROOT / personas.csv_relpath(p["id"]))
    assert insole.recovery_trend(df, insole.summarise(df, form.patient.visit_date), form.patient.visit_date)["status"] == "no_fall"


def test_protein_gap_hedi_espen_target_and_stated_assumptions():
    form, _, _ = hedi()
    g = nutrition.protein_gap(form)
    assert g["target_g_per_day"] == [81.6, 102.0]        # 68 kg x 1.2-1.5 g/kg
    assert g["estimate_g_per_day"] == pytest.approx(32.4, abs=0.1)
    assert g["gap_g_per_day"][0] > 45 and g["label"] == "Estimate – for the dietitian to adjust"
    assert g["texture"] == "soft, easy to chew"           # dentures hurt
    assert all(b["assumption"] for b in g["breakdown"]) and g["uses_dna"] is False


@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setenv("MITUS_DB", str(tmp_path / "test.db"))
    import db
    importlib.reload(db)
    import main
    importlib.reload(main)
    importlib.reload(seed)
    seed.seed()
    return TestClient(main.app)


def test_protein_gap_ignores_the_dna_report(client):
    with_dna = client.get("/patients/ZFC-0417/protein").json()
    assert client.delete("/patients/ZFC-0417/dna-report").status_code == 204
    assert client.get("/patients/ZFC-0417/protein").json() == with_dna


def test_flags_api_carries_margins_without_changing_flags(client):
    flags = {f["rule_id"]: f for f in client.get("/patients/ZFC-0417/flags").json()}
    assert flags["R3"]["flag"]["level"] == "strong" and flags["R3"]["near_threshold"] is True
    assert any(m["key"] == "steps_drop" for m in flags["R3"]["margins"])


def test_handout_only_from_signed_off_section_5_and_accepted_flags(client):
    pid = "ZFC-0417"
    assert client.get(f"/patients/{pid}/handout").json()["available"] is False   # not signed off yet
    flags = {f["rule_id"]: f for f in client.get(f"/patients/{pid}/flags").json()}
    client.post(f"/flags/{flags['R3']['id']}/decision",
                json={"action": "accept", "note": "Walks less since the fall", "dietitian_name": "D. Test"})
    client.post(f"/flags/{flags['R1']['id']}/decision",
                json={"action": "dismiss", "note": "Scale differs", "dietitian_name": "D. Test"})
    client.put(f"/patients/{pid}/form", json={"dietitian": {
        "notes": "Clinical note, not for the patient", "patient_next_steps": "Walk 10 minutes after lunch.",
        "dietitian_name": "D. Test", "signed_off": True}})
    h = client.get(f"/patients/{pid}/handout").json()
    assert h["available"] and [t["rule_id"] for t in h["topics"]] == ["R3"]     # dismissed R1, undecided R2 left out
    assert h["next_steps"] == "Walk 10 minutes after lunch."
    text = str(h)
    assert "Clinical note" not in text and "ACTN3" not in text and "GeneStep" not in text
