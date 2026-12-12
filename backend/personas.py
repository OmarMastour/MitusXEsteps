"""Five SYNTHETIC personas (fictional data) used as a demo roster and as test fixtures.

Nothing here comes from the given input files, and nothing here is ever written to input/.
Each persona has: a profile (story, habits, mobility, medicines, goals and worries in their own words),
a completed intake form, and a spec for a 90-day insole CSV in Hedi's format, generated
deterministically by generate_rows() (seeded NumPy) into data/synthetic/.

Expected flags (asserted in tests/test_personas.py):
  ZFC-0521 Leila Ben Salah    healthy                         -> none
  ZFC-0533 Mohamed Trabelsi  borderline (-4.8%, -25%, -0.08) -> none, near R1/R3 thresholds
  ZFC-0548 Margaret Chaabane    low intake, stable weight       -> R2 only
  ZFC-0552 Youssef Gharbi      insole rarely worn              -> R3 not enough data
  ZFC-0569 Fatma Jlassi  frail, two falls                -> R1 strong, R2, R3 strong
"""
from __future__ import annotations

import csv
import io
from datetime import date, timedelta
from pathlib import Path
from typing import Any

import numpy as np

SYNTHETIC_LABEL = "Synthetic persona – fictional data"
SYNTHETIC_DIR = Path(__file__).resolve().parent.parent / "data" / "synthetic"
CSV_HEADER = ["date", "insole_worn_h", "steps", "walking_min", "avg_step_length_cm", "gait_speed_m_s", "event"]
START, DAYS = date(2026, 9, 1), 90  # same 90-day span as Hedi's file


def csv_relpath(pid: str) -> str:
    """Path stored in the DB, relative to the repo root (like input/hedi_daily_steps.csv)."""
    return f"data/synthetic/{pid}_synthetic_daily_steps.csv"


PERSONAS: list[dict[str, Any]] = [
    {
        "id": "ZFC-0521",
        "profile": {
            "sex": "F",
            "background": "Born in Sousse, retired primary-school teacher. Moved here 40 years ago.",
            "living": "Lives with her husband Rui in a house with a garden.",
            "story": "Active and well: walks the dog twice a day and swims on Tuesdays.",
            "habits": ["Porridge with fruit every morning", "Swims with a friend on Tuesdays",
                       "Cooks fish or beans most days", "Walks the dog morning and evening"],
            "mobility": "\"I walk everywhere. Only my knees complain on the stairs.\"",
            "medicines": ["A small pill for cholesterol"],
            "goals": "\"Keep up with my grandchildren and keep swimming.\"",
            "worries": "\"Nothing much. Maybe my knees, one day.\"",
        },
        "form": {
            "patient": {"full_name": "Leila Ben Salah", "date_of_birth": "1958-05-02", "patient_file": "ZFC-0521",
                        "lives_with": "my husband", "visit_date": "2026-11-27", "filled_in_by": "patient"},
            "body": {"height_cm": 162, "weight_kg": 63.5, "weight_6m_ago_kg": 63, "unplanned_weight_loss": False},
            "eating": {"meals_per_day": 3, "appetite": "normal",
                       "protein_per_week": {"eggs": 3, "meat": 3, "fish": 3, "legumes": 4},
                       "dairy_per_day": 2, "dairy_details": "milk in coffee, cheese",
                       "water_glasses_per_day": 7, "chewing_problems": False, "supplements": "none"},
            "activity": {"walking": "walks the dog twice a day, swims weekly", "fall_last_6m": False,
                         "fall_count": 0, "uses_smart_insole": True, "medicines": "cholesterol",
                         "daylight": "daily"},
        },
        "insole": {
            "seed": 521, "wear_h": 13.0, "p_not_worn": 0.03, "p_short": 0.02,
            "steps": [("2026-09-01", 7600), ("2026-11-29", 7700)],
            "gait": [("2026-09-01", 1.21), ("2026-11-29", 1.21)],
            "events": {"2026-10-18": {"text": "Walking-club day out", "steps": 1.6}},
        },
        "expected": {"R1": None, "R2": None, "R3": None},
    },
    {
        "id": "ZFC-0533",
        "profile": {
            "sex": "M",
            "background": "Retired lorry driver from Sfax. Drove across North Africa and Europe for 35 years.",
            "living": "Lives alone since his divorce; his son visits on Sundays.",
            "story": "Close to several thresholds but under all of them: a little lighter, a little slower.",
            "habits": ["Coffee and bread at the café every morning", "Ready meals on weekdays",
                       "Sunday lunch with his son", "Watches football in the evening"],
            "mobility": "\"My legs are a bit heavy since the summer. I still go to the café on foot.\"",
            "medicines": ["Tablets for blood pressure", "A pill for the prostate"],
            "goals": "\"Stay in my flat and keep driving to see my son.\"",
            "worries": "\"I lost a few kilos without trying. Is that normal at my age?\"",
        },
        "form": {
            "patient": {"full_name": "Mohamed Trabelsi", "date_of_birth": "1952-07-19", "patient_file": "ZFC-0533",
                        "lives_with": "alone", "visit_date": "2026-11-24", "filled_in_by": "patient"},
            # 83.0 -> 79.0 kg = -4.8%: ticked, but under the 5% needed for R1.
            "body": {"height_cm": 176, "weight_kg": 79, "weight_6m_ago_kg": 83, "unplanned_weight_loss": True},
            "eating": {"meals_per_day": 3, "appetite": "less",
                       "protein_per_week": {"eggs": 2, "meat": 4, "fish": 1, "legumes": 1},
                       "dairy_per_day": 1, "dairy_details": "cheese",
                       "water_glasses_per_day": 4, "chewing_problems": False, "supplements": "none"},
            "activity": {"walking": "walks to the café, a bit slower since summer", "fall_last_6m": False,
                         "fall_count": 0, "uses_smart_insole": True, "medicines": "blood pressure, prostate",
                         "daylight": "sometimes"},
        },
        "insole": {
            "seed": 533, "wear_h": 12.5, "p_not_worn": 0.04, "p_short": 0.03,
            "steps": [("2026-09-01", 6200), ("2026-10-10", 6100), ("2026-11-10", 5000), ("2026-11-29", 4700)],
            "gait": [("2026-09-01", 1.11), ("2026-10-10", 1.10), ("2026-11-29", 1.03)],
            # Window kept fully worn (7 valid days -> the median is one real day), then calibrated so the
            # visit-week medians land on the persona's design: steps -25%, gait -0.08 m/s.
            "force_valid": ("2026-11-18", "2026-11-24"),
            "calibrate": {"visit": "2026-11-24", "steps_pct": -25.0, "gait_drop": 0.08},
        },
        "expected": {"R1": None, "R2": None, "R3": None},
    },
    {
        "id": "ZFC-0548",
        "profile": {
            "sex": "F",
            "background": "Born in Manchester, retired seamstress. Married a Tunisian and has lived here since 1972.",
            "living": "Lives alone since her husband Tom died in August.",
            "story": "Recently widowed: eats one or two small meals a day; weight still stable.",
            "habits": ["Tea and toast, often instead of lunch", "Rarely cooks a hot meal now",
                       "Goes to Mass on Sunday", "Walks to the corner shop"],
            "mobility": "\"I get about fine. I just don't see the point of going out much.\"",
            "medicines": ["Thyroid tablet every morning", "Eye drops"],
            "goals": "\"Get back to cooking for the family on Sundays.\"",
            "worries": "\"Cooking for one feels pointless. Some days I forget to eat.\"",
        },
        "form": {
            "patient": {"full_name": "Margaret Chaabane", "date_of_birth": "1947-02-11", "patient_file": "ZFC-0548",
                        "lives_with": "alone (husband died in August)", "visit_date": "2026-11-26",
                        "filled_in_by": "patient"},
            "body": {"height_cm": 158, "weight_kg": 59.5, "weight_6m_ago_kg": 60, "unplanned_weight_loss": False},
            "eating": {"meals_per_day": 2, "appetite": "less",
                       "protein_per_week": {"eggs": 2, "meat": 0, "fish": 1, "legumes": 1},
                       "dairy_per_day": 2, "dairy_details": "milk in tea",
                       "water_glasses_per_day": 5, "chewing_problems": False, "supplements": "none"},
            "activity": {"walking": "to the shop and to church", "fall_last_6m": False, "fall_count": 0,
                         "uses_smart_insole": True, "medicines": "thyroid tablet, eye drops",
                         "daylight": "sometimes"},
        },
        "insole": {
            "seed": 548, "wear_h": 12.0, "p_not_worn": 0.06, "p_short": 0.03,
            "steps": [("2026-09-01", 4300), ("2026-11-29", 4050)],
            "gait": [("2026-09-01", 0.97), ("2026-11-29", 0.95)],
        },
        "expected": {"R1": None, "R2": "review", "R3": None},
    },
    {
        "id": "ZFC-0552",
        "profile": {
            "sex": "M",
            "background": "Born in Kairouan, retired postal worker. Sings in a malouf choir.",
            "living": "Lives with his wife Akosua in a third-floor flat with a lift.",
            "story": "Wears the insole rarely: it does not fit his diabetic shoes.",
            "habits": ["Rice and stew with fish or beans", "Choir practice on Thursdays",
                       "Plays draughts with neighbours", "Three meals, cooked by his wife"],
            "mobility": "\"I walk to choir and back. The insole hurts in my special shoes, so I leave it.\"",
            "medicines": ["Tablets for diabetes", "Blood pressure pill"],
            "goals": "\"Keep my feet healthy and keep singing.\"",
            "worries": "\"My feet, because of the sugar.\"",
        },
        "form": {
            "patient": {"full_name": "Youssef Gharbi", "date_of_birth": "1945-09-30", "patient_file": "ZFC-0552",
                        "lives_with": "my wife", "visit_date": "2026-11-20", "filled_in_by": "family"},
            "body": {"height_cm": 170, "weight_kg": 77.5, "weight_6m_ago_kg": 78, "unplanned_weight_loss": False},
            "eating": {"meals_per_day": 3, "appetite": "normal",
                       "protein_per_week": {"eggs": 2, "meat": 2, "fish": 3, "legumes": 3},
                       "dairy_per_day": 1, "dairy_details": "yogurt",
                       "water_glasses_per_day": 6, "chewing_problems": False, "supplements": "none"},
            "activity": {"walking": "to church and the shops", "fall_last_6m": False, "fall_count": 0,
                         "uses_smart_insole": True, "medicines": "diabetes tablets, blood pressure",
                         "daylight": "daily"},
        },
        "insole": {
            "seed": 552, "wear_h": 11.0, "p_not_worn": 0.45, "p_short": 0.25,
            "steps": [("2026-09-01", 5200), ("2026-11-29", 5100)],
            "gait": [("2026-09-01", 1.02), ("2026-11-29", 1.01)],
            "events": {"2026-09-22": {"text": "New diabetic shoes – insole does not fit", "status": "not_worn"}},
            # Visit week 14-20 Nov: only 2 days worn >= 8 h, so R3 cannot decide.
            "status": {"2026-11-14": "not_worn", "2026-11-15": "short", "2026-11-16": "valid",
                       "2026-11-17": "not_worn", "2026-11-18": "not_worn", "2026-11-19": "valid",
                       "2026-11-20": "short"},
        },
        "expected": {"R1": None, "R2": None, "R3": "insufficient_data"},
    },
    {
        "id": "ZFC-0569",
        "profile": {
            "sex": "F",
            "background": "Born in Bizerte, retired pharmacist. Widowed for ten years.",
            "living": "Lives alone in a ground-floor flat; home help three mornings a week. Her daughter lives abroad.",
            "story": "Frail: lost 6 kg, eats little, and has fallen twice since October.",
            "habits": ["Coffee and a biscuit for breakfast", "Soup at lunch, often skips dinner",
                       "Crosswords every afternoon", "Calls her daughter on Sundays"],
            "mobility": "\"I hold on to the furniture now. After the second fall I am afraid to go out.\"",
            "medicines": ["Water tablet", "Blood thinner", "Something for my bones",
                          "A sleeping pill sometimes"],
            "goals": "\"Stay in my own home. Not go into a care home.\"",
            "worries": "\"Falling again when nobody is here.\"",
        },
        "form": {
            "patient": {"full_name": "Fatma Jlassi", "date_of_birth": "1940-04-08", "patient_file": "ZFC-0569",
                        "lives_with": "alone, home help 3 mornings a week", "visit_date": "2026-11-28",
                        "filled_in_by": "staff"},
            # 51 -> 45 kg = -11.8%: R1 strong.
            "body": {"height_cm": 160, "weight_kg": 45, "weight_6m_ago_kg": 51, "unplanned_weight_loss": True},
            "eating": {"meals_per_day": 2, "appetite": "less",
                       "protein_per_week": {"eggs": 1, "meat": 1, "fish": 1, "legumes": 0},
                       "dairy_per_day": 1, "dairy_details": "milk in coffee",
                       "water_glasses_per_day": 3, "chewing_problems": True,
                       "chewing_details": "dry mouth, meat is hard to swallow", "supplements": "calcium"},
            "activity": {"walking": "indoors only since the second fall", "fall_last_6m": True, "fall_count": 2,
                         "uses_smart_insole": True,
                         "medicines": "water tablet, blood thinner, bone tablet, sleeping pill",
                         "daylight": "rarely"},
        },
        "insole": {
            "seed": 569, "wear_h": 10.0, "p_not_worn": 0.05, "p_short": 0.04,
            "steps": [("2026-09-01", 2700), ("2026-10-13", 2650), ("2026-10-20", 1700), ("2026-11-05", 2000),
                      ("2026-11-15", 1400), ("2026-11-29", 1350)],
            "gait": [("2026-09-01", 0.84), ("2026-10-13", 0.83), ("2026-10-20", 0.72), ("2026-11-05", 0.74),
                     ("2026-11-15", 0.66), ("2026-11-29", 0.65)],
            "events": {
                "2026-10-14": {"text": "Fall in the bathroom at night, no fracture", "steps": 0.35, "gait": -0.06, "status": "valid"},
                "2026-11-12": {"text": "Fall getting out of bed, seen by GP", "steps": 0.3, "gait": -0.06, "status": "valid"},
                "2026-11-13": {"text": "Insole not worn, resting at home", "status": "not_worn"},
            },
        },
        "expected": {"R1": "strong", "R2": "review", "R3": "strong"},
    },
]

BY_ID = {p["id"]: p for p in PERSONAS}


# ---------- deterministic insole generator ----------

def _interp(keyframes: list[tuple[str, float]], d: date) -> float:
    xs = [date.fromisoformat(k).toordinal() for k, _ in keyframes]
    return float(np.interp(d.toordinal(), xs, [v for _, v in keyframes]))


def generate_rows(spec: dict) -> list[dict]:
    """One row per day, 90 days, Hedi's columns. Same spec -> same rows (seeded RNG, fixed draw order)."""
    rng = np.random.default_rng(spec["seed"])
    events = spec.get("events", {})
    forced = dict(spec.get("status", {}))
    if "force_valid" in spec:
        a, b = (date.fromisoformat(x) for x in spec["force_valid"])
        forced.update({(a + timedelta(i)).isoformat(): "valid" for i in range((b - a).days + 1)})

    rows = []
    for i in range(DAYS):
        d = START + timedelta(i)
        key = d.isoformat()
        # Draw every number every day, in the same order, so one override never shifts later days.
        u, n_hours, n_steps, n_gait, n_len, short_h = (
            rng.random(), rng.normal(), rng.normal(), rng.normal(), rng.normal(), rng.uniform(1.5, 6.5))
        ev = events.get(key, {})
        status = ev.get("status") or forced.get(key) or (
            "not_worn" if u < spec["p_not_worn"] else "short" if u < spec["p_not_worn"] + spec["p_short"] else "valid")
        if status == "not_worn":
            rows.append({"date": key, "insole_worn_h": 0, "steps": None, "walking_min": None,
                         "avg_step_length_cm": None, "gait_speed_m_s": None, "event": ev.get("text", "Insole not worn")})
            continue
        weekend = 0.92 if d.weekday() >= 5 else 1.0
        steps = _interp(spec["steps"], d) * weekend * float(np.exp(0.13 * n_steps)) * ev.get("steps", 1.0)
        gait = _interp(spec["gait"], d) + 0.025 * n_gait + ev.get("gait", 0.0)
        worn = float(np.clip(spec["wear_h"] + 1.0 * n_hours, 8.3, 15.5))
        text = ev.get("text", "")
        if status == "short":
            worn = short_h
            steps *= worn / spec["wear_h"]
            text = text or "Short wear day"
        rows.append({"date": key, "insole_worn_h": round(worn, 1), "steps": steps, "walking_min": None,
                     "avg_step_length_cm": round(25 + 30 * gait + n_len), "gait_speed_m_s": gait, "event": text})

    if "calibrate" in spec:
        _calibrate(rows, spec["calibrate"])
    for r in rows:
        if r["steps"] is not None:
            r["steps"] = int(round(r["steps"]))
            r["gait_speed_m_s"] = round(r["gait_speed_m_s"], 2)
            # Hedi's file: about 96 steps per walking minute, a little fewer when slower.
            r["walking_min"] = int(round(r["steps"] / (96 + 20 * (r["gait_speed_m_s"] - 1.05))))
    return rows


def _calibrate(rows: list[dict], c: dict) -> None:
    """Shift the visit week so its medians sit exactly on the persona's design (borderline persona only).
    Days keep their noise and order; only the week's level moves."""
    from rules import THRESHOLDS  # local import: rules imports models only

    valid = [r for r in rows if r["steps"] is not None and r["insole_worn_h"] >= THRESHOLDS["min_wear_hours"]]
    base = valid[: THRESHOLDS["baseline_valid_days"]]
    base_steps = float(np.median([round(r["steps"]) for r in base]))
    base_gait = float(np.median([round(r["gait_speed_m_s"], 2) for r in base]))
    end = date.fromisoformat(c["visit"])
    start = end - timedelta(days=THRESHOLDS["window_days"] - 1)
    week = [r for r in valid if start <= date.fromisoformat(r["date"]) <= end]
    f = base_steps * (1 + c["steps_pct"] / 100) / float(np.median([r["steps"] for r in week]))
    g = base_gait - c["gait_drop"] - float(np.median([r["gait_speed_m_s"] for r in week]))
    for r in week:
        r["steps"] *= f
        r["gait_speed_m_s"] += g


def to_csv(rows: list[dict]) -> str:
    buf = io.StringIO()
    w = csv.writer(buf, lineterminator="\n")
    w.writerow(CSV_HEADER)
    for r in rows:
        g = r["gait_speed_m_s"]
        w.writerow([r["date"], f"{r['insole_worn_h']:g}", "" if r["steps"] is None else r["steps"],
                    "" if r["walking_min"] is None else r["walking_min"],
                    "" if r["avg_step_length_cm"] is None else r["avg_step_length_cm"],
                    "" if g is None else f"{g:.2f}", r["event"]])
    return buf.getvalue()


def write_all(out_dir: Path = SYNTHETIC_DIR) -> list[Path]:
    out_dir.mkdir(parents=True, exist_ok=True)
    paths = []
    for p in PERSONAS:
        path = out_dir / Path(csv_relpath(p["id"])).name
        path.write_text(to_csv(generate_rows(p["insole"])), encoding="utf-8", newline="\n")
        paths.append(path)
    return paths
