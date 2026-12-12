"""Load Hedi Mansour's paper-form answers and his DNA wellness report into the DB.

Values are transcribed from input/Hedi_nutrition_form.png and input/hedi_genetic_form.png.
Nothing is added to Hedi's record that is not on those documents.
Also seeds the 5 SYNTHETIC personas from personas.py (fictional, labelled as such). Idempotent: running it again resets the demo (Hedi's form, section 5, decisions, DNA report).
"""
from __future__ import annotations

import db
import personas
from models import IntakeForm

PATIENT_ID = "ZFC-0417"

HEDI_FORM = {
    "patient": {
        "full_name": "Hedi Mansour",
        "date_of_birth": "1955-03-14",
        "patient_file": "ZFC-0417",
        "lives_with": "my daughter",
        "visit_date": "2026-11-25",
    },
    "body": {"height_cm": 172, "weight_kg": 68, "weight_6m_ago_kg": 74, "unplanned_weight_loss": True},
    "eating": {
        "meals_per_day": 2,
        "appetite": "less",
        "protein_per_week": {"eggs": 2, "meat": 1, "fish": 0, "legumes": 3},
        "dairy_per_day": 1,
        "dairy_details": "yogurt",
        "water_glasses_per_day": 3,
        "chewing_problems": True,
        "chewing_details": "dentures hurt",
        "supplements": "none",
    },
    "activity": {
        "walking": "walks less since the fall in October",
        "fall_last_6m": True,
        "fall_count": 1,
        "uses_smart_insole": True,
        "medicines": "for blood pressure",
        # Paper: free text "rarely goes out" -> structured choice "rarely".
        "daylight": "rarely",
    },
}

# GeneStep report: customer "Hedi M.", sample received 2 Nov 2026, report 20 Nov 2026.
HEDI_DNA = {
    "vendor": "GeneStep",
    "customer_name_on_report": "Hedi M.",
    "sample_received": "2026-11-02",
    "report_date": "2026-11-20",
    "vendor_disclaimer": "This is a wellness report, not a medical test. "
                         "Talk to a health professional before changing your diet.",
    "results": [
        {"gene": "ACTN3", "rsid": "rs1815739", "genotype": "XX",
         "claim": "Your muscles may respond differently to training.",
         "recommendation": "Increase your protein by 30%.", "evidence_level": "limited"},
        {"gene": "VDR", "rsid": "rs2228570", "genotype": "Ff",
         "claim": "You may use vitamin D a little less well.",
         "recommendation": "Ask your doctor to check your vitamin D.", "evidence_level": "limited to moderate"},
        {"gene": "MTHFR", "rsid": "rs1801133", "genotype": "CT",
         "claim": "You may process folate a little more slowly.",
         "recommendation": "Eat leafy greens. A blood test can check your folate.", "evidence_level": "moderate"},
    ],
}


# Roster profile. Only facts from the inputs: the paper form, and the exercise brief for his sex.
# Background, goals and worries are not in the inputs, so they stay empty ("Not recorded").
HEDI_PROFILE = {
    "sex": "M",
    "sex_source": "From the exercise brief; sex is not on the paper form.",
    "background": None,
    "living": "Lives with his daughter.",
    "story": "Lost 6 kg in six months, dentures hurt, fell at home on 1 October and walks less since.",
    "habits": ["2 meals a day", "Yogurt once a day", "3 glasses of water a day", "Rarely goes out"],
    "mobility": "Walks less since the fall in October.",
    "medicines": ["For blood pressure"],
    "goals": None,
    "worries": None,
}

EMPTY_SECTION_5 = {"notes": None, "dietitian_name": None, "signed_off": False, "signed_off_at": None}


def _seed_patient(pid: str, form_data: dict, insole_csv: str, profile: dict, synthetic: bool) -> None:
    form = IntakeForm.model_validate(form_data)  # validates ranges and dates
    db.upsert_patient(pid, form.patient.full_name or pid, insole_csv=insole_csv)
    db.save_form(pid, form.model_dump(mode="json"), dict(EMPTY_SECTION_5))
    db.reset_demo_decisions(pid)
    db.put_profile(pid, profile, synthetic=synthetic)


def seed() -> None:
    db.init_db()
    _seed_patient(PATIENT_ID, HEDI_FORM, "input/hedi_daily_steps.csv", HEDI_PROFILE, synthetic=False)
    # Consent to share is not stated anywhere in the inputs, so it is stored as unknown (NULL).
    db.put_dna(PATIENT_ID, HEDI_DNA, consent=None)

    # Synthetic personas (fictional, labelled). Their CSVs live in data/synthetic/, never in input/.
    if not all((personas.SYNTHETIC_DIR.parent.parent / personas.csv_relpath(p["id"])).exists()
               for p in personas.PERSONAS):
        personas.write_all()
    for p in personas.PERSONAS:
        _seed_patient(p["id"], p["form"], personas.csv_relpath(p["id"]), p["profile"], synthetic=True)
    print(f"Seeded {PATIENT_ID} and {len(personas.PERSONAS)} synthetic personas into {db.DB_PATH}")


if __name__ == "__main__":
    seed()
