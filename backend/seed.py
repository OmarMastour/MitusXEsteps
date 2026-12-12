"""Load Hedi Mansour's paper-form answers and his DNA wellness report into the DB.

Values are transcribed from input/Hedi_nutrition_form.png and input/hedi_genetic_form.png.
Nothing is added that is not on those documents. Idempotent: running it again resets the demo (Hedi's form, section 5, decisions, DNA report).
"""
from __future__ import annotations

import db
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


def seed() -> None:
    db.init_db()
    if not db.get_patient(PATIENT_ID):
        db.create_patient(PATIENT_ID, "Hedi Mansour", insole_csv="input/hedi_daily_steps.csv")
    form = IntakeForm.model_validate(HEDI_FORM)  # validates ranges and dates
    db.save_form(PATIENT_ID, form.model_dump(mode="json"), {"notes": None, "dietitian_name": None,
                                                             "signed_off": False, "signed_off_at": None})
    db.reset_demo_decisions(PATIENT_ID)
    # Consent to share is not stated anywhere in the inputs, so it is stored as unknown (NULL).
    db.put_dna(PATIENT_ID, HEDI_DNA, consent=None)
    print(f"Seeded {PATIENT_ID} into {db.DB_PATH}")


if __name__ == "__main__":
    seed()
