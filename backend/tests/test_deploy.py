"""Deployment safety: the bundled copy of Hédi's insole file is byte-identical to input/, and /api/... routes work."""
import importlib
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

ROOT = Path(__file__).resolve().parents[2]


def test_deploy_copy_matches_input_byte_for_byte():
    assert (ROOT / "backend" / "deploy_data" / "hedi_daily_steps.csv").read_bytes() == \
        (ROOT / "input" / "hedi_daily_steps.csv").read_bytes()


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


@pytest.fixture
def vercel_client(tmp_path, monkeypatch):
    """Simulates a fresh Vercel instance: empty DB, data prepared under a temp 'tmp' folder on first import."""
    monkeypatch.setenv("VERCEL", "1")
    monkeypatch.setenv("MITUS_DB", str(tmp_path / "tmp" / "app.db"))
    monkeypatch.setenv("MITUS_DATA_ROOT", str(tmp_path / "tmp"))
    import db, personas
    importlib.reload(db)
    importlib.reload(personas)
    import main
    importlib.reload(main)
    yield TestClient(main.app)
    monkeypatch.delenv("VERCEL")
    importlib.reload(personas)


def test_fresh_vercel_instance_seeds_itself(vercel_client, tmp_path):
    roster = vercel_client.get("/api/roster")
    assert roster.status_code == 200
    assert len(roster.json()) == 6
    hedi = next(r for r in roster.json() if r["id"] == "ZFC-0417")
    flags = {f["rule_id"]: f["level"] for f in hedi["flags"]}
    assert flags == {"R1": "review", "R2": "review", "R3": "strong"}
    assert (tmp_path / "tmp" / "input" / "hedi_daily_steps.csv").exists()


def test_api_prefix_is_accepted(client: TestClient):
    plain = client.get("/patients/ZFC-0417/flags")
    prefixed = client.get("/api/patients/ZFC-0417/flags")
    assert plain.status_code == prefixed.status_code == 200
    assert plain.json() == prefixed.json()
