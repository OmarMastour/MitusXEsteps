"""SQLite read/write with the standard library. One file, a handful of tables.

Genetic data (GDPR Art. 9 special category) lives in its own table, `dna_reports`,
is only reached through the dna functions below, and every access is logged.
"""
from __future__ import annotations

import json
import os
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Iterator, Optional

# On Vercel only /tmp is writable, so the demo database lives there (recreated on each cold start).
_DEFAULT_DB = Path("/tmp/mitus/app.db") if os.environ.get("VERCEL") else Path(__file__).parent / "data" / "app.db"
DB_PATH = Path(os.environ.get("MITUS_DB", _DEFAULT_DB))

SCHEMA = """
CREATE TABLE IF NOT EXISTS patients (
    id          TEXT PRIMARY KEY,
    full_name   TEXT NOT NULL,
    insole_csv  TEXT,
    created_at  TEXT NOT NULL
);
-- Non-clinical profile shown on the roster (story, habits, goals). `synthetic` = 1 for demo personas.
CREATE TABLE IF NOT EXISTS profiles (
    patient_id  TEXT PRIMARY KEY REFERENCES patients(id),
    profile     TEXT NOT NULL,
    synthetic   INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS forms (
    patient_id  TEXT PRIMARY KEY REFERENCES patients(id),
    form        TEXT NOT NULL,
    dietitian   TEXT NOT NULL,
    updated_at  TEXT NOT NULL
);
-- Append-only audit trail: rows are never updated or deleted.
CREATE TABLE IF NOT EXISTS flag_decisions (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    flag_id         TEXT NOT NULL,
    patient_id      TEXT NOT NULL,
    rule_id         TEXT NOT NULL,
    action          TEXT NOT NULL CHECK (action IN ('accept', 'dismiss')),
    note            TEXT NOT NULL,
    dietitian_name  TEXT NOT NULL,
    flag_snapshot   TEXT NOT NULL,
    decided_at      TEXT NOT NULL
);
-- Special-category data: separate table, restricted access, hard delete on request.
CREATE TABLE IF NOT EXISTS dna_reports (
    patient_id        TEXT PRIMARY KEY REFERENCES patients(id),
    report            TEXT NOT NULL,
    consent_to_share  INTEGER,
    received_at       TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS dna_access_log (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    patient_id  TEXT NOT NULL,
    action      TEXT NOT NULL,
    at          TEXT NOT NULL
);
"""


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


@contextmanager
def connect() -> Iterator[sqlite3.Connection]:
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    con = sqlite3.connect(DB_PATH)
    con.row_factory = sqlite3.Row
    try:
        yield con
        con.commit()
    finally:
        con.close()


def init_db() -> None:
    with connect() as con:
        con.executescript(SCHEMA)


# ---------- patients ----------

def list_patients() -> list[dict]:
    with connect() as con:
        return [dict(r) for r in con.execute("SELECT id, full_name, created_at FROM patients ORDER BY id")]


def get_patient(pid: str) -> Optional[dict]:
    with connect() as con:
        r = con.execute("SELECT * FROM patients WHERE id = ?", (pid,)).fetchone()
        return dict(r) if r else None


def create_patient(pid: str, full_name: str, insole_csv: Optional[str] = None) -> None:
    with connect() as con:
        con.execute(
            "INSERT INTO patients (id, full_name, insole_csv, created_at) VALUES (?, ?, ?, ?)",
            (pid, full_name, insole_csv, now_iso()),
        )


def upsert_patient(pid: str, full_name: str, insole_csv: Optional[str] = None) -> None:
    """Seed helper: create the patient, or refresh its name and insole path."""
    with connect() as con:
        con.execute(
            """INSERT INTO patients (id, full_name, insole_csv, created_at) VALUES (?, ?, ?, ?)
               ON CONFLICT(id) DO UPDATE SET full_name = excluded.full_name, insole_csv = excluded.insole_csv""",
            (pid, full_name, insole_csv, now_iso()),
        )


# ---------- profiles (non-clinical) ----------

def put_profile(pid: str, profile: dict, synthetic: bool) -> None:
    with connect() as con:
        con.execute(
            """INSERT INTO profiles (patient_id, profile, synthetic) VALUES (?, ?, ?)
               ON CONFLICT(patient_id) DO UPDATE SET profile = excluded.profile, synthetic = excluded.synthetic""",
            (pid, json.dumps(profile), int(synthetic)),
        )


def get_profile(pid: str) -> Optional[dict]:
    with connect() as con:
        r = con.execute("SELECT * FROM profiles WHERE patient_id = ?", (pid,)).fetchone()
    return None if not r else {"profile": json.loads(r["profile"]), "synthetic": bool(r["synthetic"])}


# ---------- forms ----------

def get_form(pid: str) -> Optional[dict]:
    with connect() as con:
        r = con.execute("SELECT * FROM forms WHERE patient_id = ?", (pid,)).fetchone()
    if not r:
        return None
    return {"form": json.loads(r["form"]), "dietitian": json.loads(r["dietitian"]), "updated_at": r["updated_at"]}


def save_form(pid: str, form: dict, dietitian: dict) -> None:
    with connect() as con:
        con.execute(
            """INSERT INTO forms (patient_id, form, dietitian, updated_at) VALUES (?, ?, ?, ?)
               ON CONFLICT(patient_id) DO UPDATE SET form = excluded.form,
               dietitian = excluded.dietitian, updated_at = excluded.updated_at""",
            (pid, json.dumps(form), json.dumps(dietitian), now_iso()),
        )


# ---------- flag decisions ----------

def add_decision(flag_id: str, patient_id: str, rule_id: str, action: str, note: str,
                 dietitian_name: str, snapshot: dict) -> dict:
    row = {
        "flag_id": flag_id, "patient_id": patient_id, "rule_id": rule_id, "action": action,
        "note": note, "dietitian_name": dietitian_name, "decided_at": now_iso(),
    }
    with connect() as con:
        cur = con.execute(
            """INSERT INTO flag_decisions (flag_id, patient_id, rule_id, action, note, dietitian_name,
               flag_snapshot, decided_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)""",
            (flag_id, patient_id, rule_id, action, note, dietitian_name, json.dumps(snapshot), row["decided_at"]),
        )
        row["id"] = cur.lastrowid
    return row


def decisions_for_patient(pid: str) -> list[dict]:
    with connect() as con:
        rows = con.execute(
            """SELECT id, flag_id, rule_id, action, note, dietitian_name, decided_at
               FROM flag_decisions WHERE patient_id = ? ORDER BY id DESC""",
            (pid,),
        )
        return [dict(r) for r in rows]


def reset_demo_decisions(pid: str) -> None:
    """Only used by seed.py to reset the demo. The app itself never deletes decisions."""
    with connect() as con:
        con.execute("DELETE FROM flag_decisions WHERE patient_id = ?", (pid,))


# ---------- DNA report (restricted) ----------

def _log_dna(con: sqlite3.Connection, pid: str, action: str) -> None:
    con.execute("INSERT INTO dna_access_log (patient_id, action, at) VALUES (?, ?, ?)", (pid, action, now_iso()))


def get_dna(pid: str) -> Optional[dict[str, Any]]:
    with connect() as con:
        r = con.execute("SELECT * FROM dna_reports WHERE patient_id = ?", (pid,)).fetchone()
        _log_dna(con, pid, "read" if r else "read_missing")
    if not r:
        return None
    consent = r["consent_to_share"]
    return {
        "report": json.loads(r["report"]),
        "consent_to_share": None if consent is None else bool(consent),
        "received_at": r["received_at"],
    }


def put_dna(pid: str, report: dict, consent: Optional[bool] = None) -> None:
    with connect() as con:
        con.execute(
            """INSERT INTO dna_reports (patient_id, report, consent_to_share, received_at) VALUES (?, ?, ?, ?)
               ON CONFLICT(patient_id) DO UPDATE SET report = excluded.report""",
            (pid, json.dumps(report), None if consent is None else int(consent), now_iso()),
        )
        _log_dna(con, pid, "store")


def set_dna_consent(pid: str, consent: Optional[bool]) -> bool:
    with connect() as con:
        cur = con.execute(
            "UPDATE dna_reports SET consent_to_share = ? WHERE patient_id = ?",
            (None if consent is None else int(consent), pid),
        )
        _log_dna(con, pid, f"consent={consent}")
        return cur.rowcount > 0


def delete_dna(pid: str) -> bool:
    with connect() as con:
        cur = con.execute("DELETE FROM dna_reports WHERE patient_id = ?", (pid,))
        _log_dna(con, pid, "delete")
        return cur.rowcount > 0
