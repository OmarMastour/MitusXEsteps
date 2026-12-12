"""API smoke tests against a throwaway SQLite file."""
from __future__ import annotations

import importlib
import os

import pytest
from fastapi.testclient import TestClient

PID = "ZFC-0417"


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


def test_form_round_trip_and_computed(client):
    r = client.get(f"/patients/{PID}/form").json()
    assert r["computed"] == {"age": 71, "bmi": 23.0, "weight_change_pct_6m": -8.1}
    r["form"]["eating"]["water_glasses_per_day"] = 5
    r2 = client.put(f"/patients/{PID}/form", json={"form": r["form"]})
    assert r2.status_code == 200 and r2.json()["form"]["eating"]["water_glasses_per_day"] == 5


def test_filled_in_by_is_optional_and_round_trips(client):
    r = client.get(f"/patients/{PID}/form").json()
    assert r["form"]["patient"]["filled_in_by"] is None   # not on the paper form, so not seeded
    r["form"]["patient"]["filled_in_by"] = "family"
    assert client.put(f"/patients/{PID}/form", json={"form": r["form"]}).json()["form"]["patient"]["filled_in_by"] == "family"
    r["form"]["patient"]["filled_in_by"] = "neighbour"
    assert client.put(f"/patients/{PID}/form", json={"form": r["form"]}).status_code == 422


def test_invalid_form_rejected(client):
    r = client.get(f"/patients/{PID}/form").json()
    r["form"]["body"]["height_cm"] = 400
    assert client.put(f"/patients/{PID}/form", json={"form": r["form"]}).status_code == 422


def test_flags_and_decision_audit(client):
    flags = {f["rule_id"]: f for f in client.get(f"/patients/{PID}/flags").json()}
    assert [flags[r]["status"] for r in ("R1", "R2", "R3")] == ["fired"] * 3
    assert flags["R3"]["flag"]["level"] == "strong"

    fid = flags["R1"]["id"]
    assert client.post(f"/flags/{fid}/decision", json={"action": "accept", "note": "", "dietitian_name": "A"}).status_code == 422
    r = client.post(f"/flags/{fid}/decision",
                    json={"action": "accept", "note": "Confirmed on scale", "dietitian_name": "Dr Test"})
    assert r.status_code == 201 and r.json()["decided_at"]
    again = {f["rule_id"]: f for f in client.get(f"/patients/{PID}/flags").json()}
    assert again["R1"]["decisions"][0]["note"] == "Confirmed on scale"


def test_dietitian_sign_off_is_timestamped(client):
    r = client.put(f"/patients/{PID}/form",
                   json={"dietitian": {"notes": "Plan reviewed", "dietitian_name": "Dr Test", "signed_off": True}})
    assert r.json()["dietitian"]["signed_off_at"]


def test_dna_report_store_and_delete(client):
    r = client.get(f"/patients/{PID}/dna-report")
    assert r.status_code == 200 and r.json()["used_in_rules"] is False
    assert r.json()["consent_to_share"] is None
    assert client.delete(f"/patients/{PID}/dna-report").status_code == 204
    assert client.get(f"/patients/{PID}/dna-report").status_code == 404
    # Flags do not change when the DNA report is gone.
    assert all(f["status"] == "fired" for f in client.get(f"/patients/{PID}/flags").json())
