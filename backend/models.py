"""Data schema shared by the API, the DB layer and the rules.

Every intake field is optional: a paper form can come back half filled, and the
rules must then say "not enough data" instead of guessing.
"""
from __future__ import annotations

from dataclasses import dataclass, field
from datetime import date, datetime
from typing import Any, Literal, Optional

from pydantic import BaseModel, Field, field_validator, model_validator


# ---------- Intake form (paper sections 1-4) ----------

def _not_future(v: Optional[date]) -> Optional[date]:
    if v is not None and v > date.today():
        raise ValueError("date cannot be in the future")
    return v


class PatientSection(BaseModel):
    # Not on the paper form: who filled it in (his daughter may help). Not a clinical question.
    filled_in_by: Optional[Literal["patient", "family", "staff"]] = None
    full_name: Optional[str] = Field(None, max_length=120)
    date_of_birth: Optional[date] = None
    patient_file: Optional[str] = Field(None, max_length=40)
    lives_with: Optional[str] = Field(None, max_length=200)
    visit_date: Optional[date] = None

    _dates = field_validator("date_of_birth", "visit_date")(_not_future)

    @model_validator(mode="after")
    def _dob_before_visit(self):
        if self.date_of_birth and self.date_of_birth.year < 1900:
            raise ValueError("date of birth before 1900 is not plausible")
        if self.date_of_birth and self.visit_date and self.date_of_birth >= self.visit_date:
            raise ValueError("date of birth must be before the visit date")
        return self


class BodySection(BaseModel):
    height_cm: Optional[float] = Field(None, ge=100, le=230)
    weight_kg: Optional[float] = Field(None, ge=25, le=300)
    weight_6m_ago_kg: Optional[float] = Field(None, ge=25, le=300)
    unplanned_weight_loss: Optional[bool] = None


class ProteinPerWeek(BaseModel):
    eggs: Optional[int] = Field(None, ge=0, le=70)
    meat: Optional[int] = Field(None, ge=0, le=70)
    fish: Optional[int] = Field(None, ge=0, le=70)
    legumes: Optional[int] = Field(None, ge=0, le=70)


class EatingSection(BaseModel):
    meals_per_day: Optional[int] = Field(None, ge=0, le=10)
    appetite: Optional[Literal["normal", "less"]] = None
    protein_per_week: ProteinPerWeek = Field(default_factory=ProteinPerWeek)
    dairy_per_day: Optional[float] = Field(None, ge=0, le=20)
    dairy_details: Optional[str] = Field(None, max_length=200)
    water_glasses_per_day: Optional[int] = Field(None, ge=0, le=40)
    chewing_problems: Optional[bool] = None
    chewing_details: Optional[str] = Field(None, max_length=300)
    supplements: Optional[str] = Field(None, max_length=300)


class ActivitySection(BaseModel):
    walking: Optional[str] = Field(None, max_length=300)
    fall_last_6m: Optional[bool] = None
    fall_count: Optional[int] = Field(None, ge=0, le=50)
    uses_smart_insole: Optional[bool] = None
    medicines: Optional[str] = Field(None, max_length=500)
    daylight: Optional[Literal["daily", "sometimes", "rarely"]] = None


class IntakeForm(BaseModel):
    patient: PatientSection = Field(default_factory=PatientSection)
    body: BodySection = Field(default_factory=BodySection)
    eating: EatingSection = Field(default_factory=EatingSection)
    activity: ActivitySection = Field(default_factory=ActivitySection)


# ---------- Section 5: clinician only ----------

class DietitianSection(BaseModel):
    notes: Optional[str] = Field(None, max_length=4000)
    # Written FOR the patient, in plain words; printed on the handout (the clinical notes are not).
    patient_next_steps: Optional[str] = Field(None, max_length=2000)
    dietitian_name: Optional[str] = Field(None, max_length=120)
    signed_off: bool = False
    signed_off_at: Optional[datetime] = None


class FormRecord(BaseModel):
    patient_id: str
    form: IntakeForm
    dietitian: DietitianSection
    computed: dict[str, Any] = Field(default_factory=dict)
    updated_at: Optional[datetime] = None


class FormUpdate(BaseModel):
    """PUT body: send only the part you are editing (patient page vs clinician page)."""
    form: Optional[IntakeForm] = None
    dietitian: Optional[DietitianSection] = None


class PatientCreate(BaseModel):
    id: str = Field(..., min_length=1, max_length=40)
    full_name: str = Field(..., min_length=1, max_length=120)


# ---------- Flags ----------

Level = Literal["review", "strong", "insufficient_data"]


@dataclass(frozen=True)
class Flag:
    rule_id: str
    level: Level
    reason: str
    evidence: dict[str, Any] = field(default_factory=dict)
    source: str = "form"


class DecisionIn(BaseModel):
    action: Literal["accept", "dismiss"]
    note: str = Field(..., min_length=3, max_length=1000)
    dietitian_name: str = Field(..., min_length=2, max_length=120)

    @field_validator("note", "dietitian_name")
    @classmethod
    def _strip(cls, v: str) -> str:
        v = v.strip()
        if len(v) < 2:
            raise ValueError("required")
        return v


class DnaConsentUpdate(BaseModel):
    consent_to_share: Optional[bool] = None
