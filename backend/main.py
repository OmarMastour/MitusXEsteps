"""FastAPI app. Thin layer: validation, DB calls, and calls into rules.py / insole.py."""
from __future__ import annotations

import os
import shutil
from dataclasses import asdict
from datetime import date, datetime, timezone
from pathlib import Path
from typing import Optional

from fastapi import FastAPI, HTTPException, Response
from fastapi.middleware.cors import CORSMiddleware

import db
import insole
import nutrition
import personas
import rules
from models import DecisionIn, DietitianSection, DnaConsentUpdate, FormRecord, FormUpdate, IntakeForm, PatientCreate

ROOT = Path(__file__).resolve().parent.parent
ON_VERCEL = bool(os.environ.get("VERCEL"))
# On Vercel only backend/ is deployed and only /tmp is writable: data files are prepared there.
DATA_ROOT = Path(os.environ.get("MITUS_DATA_ROOT", "/tmp/mitus")) if ON_VERCEL else ROOT


class StripApiPrefix:
    """Accept /api/... as well as /... (the Vite dev proxy strips /api; a hosting rewrite may not)."""

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] == "http":
            path = scope["path"]
            if path == "/api" or path.startswith("/api/"):
                scope = dict(scope, path=path[4:] or "/")
        await self.app(scope, receive, send)


app = FastAPI(title="Mitus AI×eSteps Health API", version="1.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
)

app.add_middleware(StripApiPrefix)

db.init_db()


def _prepare_vercel() -> None:
    """First request on a fresh instance: copy Hédi's insole file, write the personas' CSVs, seed the demo DB."""
    hedi = DATA_ROOT / "input" / "hedi_daily_steps.csv"
    if not hedi.exists():
        hedi.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(Path(__file__).parent / "deploy_data" / "hedi_daily_steps.csv", hedi)
    synth = DATA_ROOT / "data" / "synthetic"
    personas.SYNTHETIC_DIR = synth
    if not all((DATA_ROOT / personas.csv_relpath(p["id"])).exists() for p in personas.PERSONAS):
        personas.write_all(synth)
    if db.get_patient("ZFC-0417") is None:
        import seed
        seed.seed()


if ON_VERCEL:
    _prepare_vercel()


# ---------- helpers ----------

def _require_patient(pid: str) -> dict:
    p = db.get_patient(pid)
    if not p:
        raise HTTPException(404, f"Unknown patient {pid}")
    return p


def _load_form(pid: str) -> tuple[IntakeForm, DietitianSection, Optional[str]]:
    row = db.get_form(pid)
    if not row:
        return IntakeForm(), DietitianSection(), None
    return IntakeForm.model_validate(row["form"]), DietitianSection.model_validate(row["dietitian"]), row["updated_at"]


def computed_fields(form: IntakeForm) -> dict:
    """Read-only derived values. Arithmetic only, no thresholds."""
    p, b = form.patient, form.body
    age = None
    if p.date_of_birth:
        ref = p.visit_date or date.today()
        age = ref.year - p.date_of_birth.year - ((ref.month, ref.day) < (p.date_of_birth.month, p.date_of_birth.day))
    bmi = round(b.weight_kg / (b.height_cm / 100) ** 2, 1) if b.weight_kg and b.height_cm else None
    change = (
        round((b.weight_kg - b.weight_6m_ago_kg) / b.weight_6m_ago_kg * 100, 1)
        if b.weight_kg and b.weight_6m_ago_kg else None
    )
    return {"age": age, "bmi": bmi, "weight_change_pct_6m": change}


def _insole_df(patient: dict):
    if not patient.get("insole_csv"):
        return None
    path = DATA_ROOT / patient["insole_csv"]
    return insole.load_csv(path) if path.exists() else None


def _insole_summary(patient: dict, form: IntakeForm) -> Optional[dict]:
    df = _insole_df(patient)
    return None if df is None else insole.summarise(df, form.patient.visit_date)


def _flag_id(pid: str, rule_id: str, form: IntakeForm) -> str:
    visit = form.patient.visit_date.isoformat() if form.patient.visit_date else "undated"
    return f"{pid}:{rule_id}:{visit}"


def _evaluate(pid: str) -> list[dict]:
    patient = _require_patient(pid)
    form, _, _ = _load_form(pid)
    summary = _insole_summary(patient, form)
    results = rules.evaluate_all(form, summary)
    margins = rules.margins(form, summary)  # display only: how close each criterion is to its cut-off
    decisions = db.decisions_for_patient(pid)
    out = []
    for rule_id, flag in results.items():
        fid = _flag_id(pid, rule_id, form)
        out.append({
            "id": fid,
            "rule_id": rule_id,
            "title": rules.RULE_TITLES[rule_id],
            "status": "not_fired" if flag is None else ("insufficient_data" if flag.level == "insufficient_data" else "fired"),
            "flag": asdict(flag) if flag else None,
            "margins": margins.get(rule_id, []),
            "near_threshold": any(m["near"] for m in margins.get(rule_id, [])),
            "decisions": [d for d in decisions if d["flag_id"] == fid],
        })
    return out


# ---------- patients & form ----------

@app.get("/patients")
def list_patients():
    return db.list_patients()


@app.post("/patients", status_code=201)
def create_patient(body: PatientCreate):
    if db.get_patient(body.id):
        raise HTTPException(409, "Patient already exists")
    db.create_patient(body.id, body.full_name)
    return db.get_patient(body.id)


@app.get("/patients/{pid}/form", response_model=FormRecord)
def get_form(pid: str):
    _require_patient(pid)
    form, diet, updated = _load_form(pid)
    return FormRecord(patient_id=pid, form=form, dietitian=diet, computed=computed_fields(form), updated_at=updated)


@app.put("/patients/{pid}/form", response_model=FormRecord)
def put_form(pid: str, body: FormUpdate):
    _require_patient(pid)
    form, diet, _ = _load_form(pid)
    if body.form is not None:
        form = body.form
    if body.dietitian is not None:
        new = body.dietitian
        # Server stamps the sign-off time; un-signing clears it.
        new.signed_off_at = (diet.signed_off_at or datetime.now(timezone.utc)) if new.signed_off else None
        diet = new
    db.save_form(pid, form.model_dump(mode="json"), diet.model_dump(mode="json"))
    return get_form(pid)


# ---------- roster & profiles ----------

LEVEL_RANK = {"strong": 3, "review": 2, "insufficient_data": 1}
EXERCISE_LABEL = "Exercise case – given input files (fictional)"


def habit_chips(form: IntakeForm) -> list[str]:
    """Up to 4 short chips, built only from the patient's own form answers (no inference)."""
    e, a, p = form.eating, form.activity, form.patient
    protein = sum(v or 0 for v in e.protein_per_week.model_dump().values())
    chips = [
        f"{a.fall_count} fall{'s' if a.fall_count != 1 else ''} in 6 months" if a.fall_last_6m and a.fall_count
        else ("Fall in 6 months" if a.fall_last_6m else None),
        "Chewing problems" if e.chewing_problems else None,
        f"{e.meals_per_day} meal{'s' if e.meals_per_day != 1 else ''}/day" if e.meals_per_day is not None else None,
        f"Protein {protein}/week" if any(v is not None for v in e.protein_per_week.model_dump().values()) else None,
        {"daily": "Outdoors daily", "sometimes": "Outdoors sometimes", "rarely": "Rarely outdoors"}.get(a.daylight or ""),
        ("Lives alone" if p.lives_with.lower().startswith("alone") else f"Lives with: {p.lives_with}")
        if p.lives_with else None,
    ]
    return [c for c in chips if c][:4]


def _profile(pid: str) -> dict:
    row = db.get_profile(pid)
    if not row:
        return {"synthetic": False, "label": None}
    return {**row["profile"], "synthetic": row["synthetic"],
            "label": personas.SYNTHETIC_LABEL if row["synthetic"] else EXERCISE_LABEL}


def _roster_entry(patient: dict) -> dict:
    pid = patient["id"]
    form, diet, updated = _load_form(pid)
    df = _insole_df(patient)
    summary = None if df is None else insole.summarise(df, form.patient.visit_date)
    results = rules.evaluate_all(form, summary)
    decisions = db.decisions_for_patient(pid)
    flags = [{
        "rule_id": rid, "title": rules.RULE_TITLES[rid], "level": f.level,
        "decided": any(d["flag_id"] == _flag_id(pid, rid, form) for d in decisions),
    } for rid, f in results.items() if f is not None]
    series = [] if df is None else [{"date": r["date"], "steps": r["steps"]} for r in insole.daily_series(df)]
    valid_dates = [r["date"] for r in series if r["steps"] is not None]
    profile = _profile(pid)
    return {
        "id": pid,
        "full_name": form.patient.full_name or patient["full_name"],
        "file": form.patient.patient_file or pid,
        "age": computed_fields(form)["age"],
        "sex": profile.get("sex"),
        "visit_date": form.patient.visit_date.isoformat() if form.patient.visit_date else None,
        "last_data_date": max(valid_dates + ([form.patient.visit_date.isoformat()] if form.patient.visit_date else []),
                              default=None),
        "story": profile.get("story"),
        "chips": habit_chips(form),
        "synthetic": profile["synthetic"],
        "label": profile["label"],
        "signed_off": diet.signed_off,
        "flags": sorted(flags, key=lambda f: -LEVEL_RANK[f["level"]]),
        "severity": sorted((LEVEL_RANK[f["level"]] for f in flags), reverse=True),
        "steps_series": series,
        "falls": [] if summary is None else [e["date"] for e in summary["events"] if "fall" in e["event"].lower()],
    }


@app.get("/roster")
def roster():
    """Triage list: most severe flags first (strong > review > not enough data), then the most recent
    data (last insole day, then visit date)."""
    rows = [_roster_entry(db.get_patient(p["id"])) for p in db.list_patients()]
    rows.sort(key=lambda r: (r["last_data_date"] or "", r["visit_date"] or ""), reverse=True)
    rows.sort(key=lambda r: r["severity"], reverse=True)  # stable: keeps recency order within a severity
    return rows


@app.get("/patients/{pid}/profile")
def get_profile(pid: str):
    _require_patient(pid)
    return _profile(pid)


# ---------- insole ----------

@app.get("/patients/{pid}/insole")
def get_insole(pid: str):
    patient = _require_patient(pid)
    df = _insole_df(patient)
    if df is None:
        return {"series": [], "summary": None}
    form, _, _ = _load_form(pid)
    summary = insole.summarise(df, form.patient.visit_date)
    base_gait = summary["baseline"]["median_gait_m_s"]
    thresholds = {k: rules.THRESHOLDS[k] for k in ("gait_speed_m_s", "gait_drop_m_s", "steps_drop_pct", "min_wear_hours")}
    # Personal gait threshold for the chart: baseline median minus the meaningful-change drop.
    thresholds["gait_personal_line_m_s"] = (
        round(base_gait - rules.THRESHOLDS["gait_drop_m_s"], 3) if base_gait is not None else None
    )
    return {"series": insole.daily_series(df), "summary": summary, "thresholds": thresholds,
            # Display only; recovery_trend is never passed to the rules.
            "recovery": insole.recovery_trend(df, summary, form.patient.visit_date)}


# ---------- flags ----------

@app.get("/patients/{pid}/flags")
def get_flags(pid: str):
    return _evaluate(pid)


@app.post("/flags/{flag_id}/decision", status_code=201)
def decide(flag_id: str, body: DecisionIn):
    try:
        pid, rule_id, _ = flag_id.split(":")
    except ValueError:
        raise HTTPException(400, "Malformed flag id")
    current = next((f for f in _evaluate(pid) if f["id"] == flag_id), None)
    if current is None or current["flag"] is None:
        raise HTTPException(409, "This flag is not active any more; reload the page")
    return db.add_decision(flag_id, pid, rule_id, body.action, body.note, body.dietitian_name, current["flag"])


# ---------- protein gap & patient handout ----------

@app.get("/patients/{pid}/protein")
def get_protein(pid: str):
    """Rough protein estimate vs ESPEN target. Reads the form only (never the DNA report)."""
    _require_patient(pid)
    form, _, _ = _load_form(pid)
    return nutrition.protein_gap(form)


# Fixed plain-language text per accepted flag (written by people, not generated).
HANDOUT_TOPICS = {
    "R1": ("Your weight",
           "You have lost some weight without trying. We will keep an eye on it together. If you can, weigh "
           "yourself once a week at the same time of day and bring the numbers to your next visit."),
    "R2": ("Eating enough",
           "Small meals and snacks through the day are easier than big meals. Try to have some protein at every "
           "meal: eggs, yogurt, cheese, fish, beans or lentils, or meat."),
    "R3": ("Staying active",
           "You are walking less than before. A short, safe walk every day helps keep your legs strong. "
           "Take your time and use support when you need it."),
}


@app.get("/patients/{pid}/handout")
def get_handout(pid: str):
    """Plain-language handout built ONLY from a signed-off section 5 and the flags the dietitian accepted."""
    _require_patient(pid)
    form, diet, _ = _load_form(pid)
    base = {"patient_name": form.patient.full_name, "visit_date": form.patient.visit_date}
    if not diet.signed_off:
        return {**base, "available": False,
                "reason": "The handout is available once the dietitian has signed off section 5."}
    accepted = []
    for f in _evaluate(pid):
        latest = f["decisions"][0] if f["decisions"] else None
        if f["flag"] and latest and latest["action"] == "accept" and f["rule_id"] in HANDOUT_TOPICS:
            title, text = HANDOUT_TOPICS[f["rule_id"]]
            accepted.append({"rule_id": f["rule_id"], "title": title, "text": text})
    return {
        **base, "available": True,
        "dietitian_name": diet.dietitian_name,
        "signed_off_at": diet.signed_off_at,
        "next_steps": diet.patient_next_steps,
        "topics": accepted,
        "sources": ["Section 5, signed off"] + ([f"Accepted: {', '.join(t['rule_id'] for t in accepted)}"] if accepted else []),
    }


# ---------- DNA report (stored, never used) ----------

DNA_LABEL = "Consumer wellness test – not a clinical test – not used in flags or advice."


def dna_guidance(form: IntakeForm) -> dict:
    """Plain-language copy for the clinician. The clinical reasons come from the form, never from the genes."""
    c, e, a = computed_fields(form), form.eating, form.activity
    protein = [
        f"age {c['age']}" if c["age"] else None,
        f"{c['weight_change_pct_6m']:+.1f}% weight in 6 months" if c["weight_change_pct_6m"] is not None else None,
        f"{e.meals_per_day} meals/day" if e.meals_per_day is not None else None,
        "appetite less than before" if e.appetite == "less" else None,
        "walks less (see insole)" if a.uses_smart_insole else None,
    ]
    vit_d = [
        f"time outside in daylight: {a.daylight}" if a.daylight else None,
        f"age {c['age']}" if c["age"] else None,
        "a fall in the last 6 months" if a.fall_last_6m else None,
        f"dairy {e.dairy_per_day:g}/day" if e.dairy_per_day is not None else None,
    ]
    join = lambda xs: ", ".join(x for x in xs if x) or "no clinical reason recorded"
    return {
        "one_liner": "Direct-to-consumer DNA wellness report brought by the patient. Kept on file; "
                     "it does not feed any rule, flag or dietary advice.",
        "if_patient_asks": (
            "\"Thank you for bringing it. These gene results are common and only weakly linked to diet, so we "
            "don't base advice on them. If we suggest more protein or a vitamin D test, it is because of your "
            "weight, your meals and how much you get out and about, not because of your genes.\""
        ),
        "clinical_reasons_instead": [
            f"Protein: {join(protein)}.",
            f"Vitamin D blood test can be considered on clinical grounds: {join(vit_d)}.",
            "Folate: a blood test is a clinical choice if intake is poor. MTHFR CT is very common "
            "and has little clinical significance on its own.",
        ],
    }


@app.get("/patients/{pid}/dna-report")
def get_dna(pid: str):
    _require_patient(pid)
    row = db.get_dna(pid)
    if not row:
        raise HTTPException(404, "No DNA report on file (none supplied, or deleted on request)")
    form, _, _ = _load_form(pid)
    return {**row, "label": DNA_LABEL, "used_in_rules": False, "guidance": dna_guidance(form)}


@app.patch("/patients/{pid}/dna-report")
def set_dna_consent(pid: str, body: DnaConsentUpdate):
    _require_patient(pid)
    if not db.set_dna_consent(pid, body.consent_to_share):
        raise HTTPException(404, "No DNA report on file")
    return get_dna(pid)


@app.delete("/patients/{pid}/dna-report", status_code=204)
def delete_dna(pid: str):
    _require_patient(pid)
    if not db.delete_dna(pid):
        raise HTTPException(404, "No DNA report on file")
    return Response(status_code=204)
