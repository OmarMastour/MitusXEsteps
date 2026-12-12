import type { FormRecord, Profile } from "@/types";
import { fmtDate, fmtNum, fmtPct } from "@/lib/utils";
import { Avatar } from "@/components/Avatar";
import { SyntheticBadge } from "@/components/SyntheticBadge";

function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-lg font-semibold tabular-nums">
        {value}
        {note && <span className="ml-1.5 text-sm font-normal text-muted-foreground">{note}</span>}
      </dd>
    </div>
  );
}

export function PatientHeader({ rec, profile }: { rec: FormRecord; profile?: Profile | null }) {
  const { patient, body } = rec.form;
  const c = rec.computed;
  return (
    <header className="rounded-lg border bg-card p-6 shadow-[0_1px_2px_rgba(20,33,43,0.05)]">
      <div className="flex items-start gap-4">
        <Avatar id={rec.patient_id} name={patient.full_name ?? rec.patient_id} size={64} tag />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-primary">Clinician view · Nutrition Service</p>
          <div className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{patient.full_name ?? "Unnamed patient"}</h1>
            <span className="text-muted-foreground">{patient.lives_with ? `Lives with: ${patient.lives_with}` : null}</span>
          </div>
          {profile?.label && <SyntheticBadge synthetic={profile.synthetic} label={profile.label} className="mt-2" />}
        </div>
      </div>
      <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3 lg:grid-cols-6">
        <Stat label="Age" value={c.age == null ? "—" : `${c.age} y`} />
        <Stat label="File" value={patient.patient_file ?? "—"} />
        <Stat label="Visit" value={fmtDate(patient.visit_date)} />
        <Stat label="BMI" value={fmtNum(c.bmi, 1)} note="kg/m²" />
        <Stat label="Weight" value={body.weight_kg == null ? "—" : `${body.weight_kg} kg`} note={body.weight_6m_ago_kg ? `was ${body.weight_6m_ago_kg}` : undefined} />
        <Stat label="Change 6 mo" value={fmtPct(c.weight_change_pct_6m)} />
      </dl>
    </header>
  );
}
