import { motion, useReducedMotion } from "motion/react";
import { CircleCheck } from "lucide-react";
import type { FormRecord, Profile, RuleResult } from "@/types";
import { fmtDate } from "@/lib/utils";
import { LEVEL } from "@/lib/levels";
import { Avatar } from "@/components/Avatar";
import { SyntheticBadge } from "@/components/SyntheticBadge";
import { CountUp } from "@/components/motion/CountUp";

function Stat({ label, children, note }: { label: string; children: React.ReactNode; note?: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-lg font-semibold tabular-nums">
        {children}
        {note && <span className="ml-1.5 text-sm font-normal text-muted-foreground">{note}</span>}
      </dd>
    </div>
  );
}

const SEGMENT_COLOR = {
  strong: "var(--color-strong)",
  review: "var(--color-review)",
  insufficient_data: "var(--color-input)",
  not_fired: "var(--color-border)",
} as const;

/** One ring segment per rule, coloured by its status, with the same words in the legend beside it.
 *  It summarises rule results only: it is not a risk score. */
function RuleRing({ flags }: { flags: RuleResult[] }) {
  const reduce = useReducedMotion();
  const r = 40, c = 2 * Math.PI * r, gap = 6, seg = c / flags.length;
  const raised = flags.filter((f) => f.status === "fired").length;
  return (
    <div className="flex items-center gap-4">
      <svg width="104" height="104" viewBox="0 0 104 104" role="img"
        aria-label={`${raised} of ${flags.length} rules raised: ${flags.map((f) => `${f.rule_id} ${f.flag ? LEVEL[f.flag.level].label : "not raised"}`).join(", ")}.`}>
        <g transform="rotate(-90 52 52)">
          {flags.map((f, i) => {
            const key = f.flag?.level ?? "not_fired";
            return (
              <motion.circle key={f.rule_id} cx="52" cy="52" r={r} fill="none" stroke={SEGMENT_COLOR[key]} strokeWidth="10"
                strokeLinecap="round" strokeDasharray={`${seg - gap} ${c}`} strokeDashoffset={-i * seg}
                initial={reduce ? false : { opacity: 0, strokeDasharray: `0 ${c}` }}
                animate={{ opacity: 1, strokeDasharray: `${seg - gap} ${c}` }}
                transition={{ duration: 0.6, delay: 0.15 + i * 0.12, ease: "easeOut" }} />
            );
          })}
        </g>
        <text x="52" y="49" textAnchor="middle" className="fill-foreground font-display" fontSize="26" fontWeight="600">{raised}</text>
        <text x="52" y="67" textAnchor="middle" className="fill-muted-foreground" fontSize="11">of {flags.length} raised</text>
      </svg>
      <ul className="flex flex-col gap-1.5 text-sm">
        {flags.map((f) => {
          const lv = f.flag ? LEVEL[f.flag.level] : null;
          const Icon = lv?.icon ?? CircleCheck;
          return (
            <li key={f.rule_id} className="flex items-center gap-2">
              <Icon className="size-4 shrink-0" style={{ color: SEGMENT_COLOR[f.flag?.level ?? "not_fired"] === "var(--color-border)" ? "var(--color-muted-foreground)" : SEGMENT_COLOR[f.flag!.level] }} aria-hidden />
              {lv ? (
                <a href={`#flag-${f.rule_id}`} className="rounded-sm underline-offset-4 hover:underline"
                  onClick={(e) => {
                    e.preventDefault();
                    const card = document.getElementById(`flag-${f.rule_id}`);
                    const smooth = !matchMedia("(prefers-reduced-motion: reduce)").matches;
                    card?.scrollIntoView({ behavior: smooth ? "smooth" : "auto", block: "start" });
                    card?.focus({ preventScroll: true });
                  }}>
                  <span className="font-medium">{f.rule_id}</span> <span className="text-muted-foreground">{lv.label}</span>
                </a>
              ) : (
                <span><span className="font-medium">{f.rule_id}</span> <span className="text-muted-foreground">Not raised</span></span>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function PatientHeader({ rec, profile, flags }: { rec: FormRecord; profile?: Profile | null; flags?: RuleResult[] }) {
  const { patient, body } = rec.form;
  const c = rec.computed;
  return (
    <header className="hero-surface overflow-hidden rounded-2xl border p-6 shadow-soft sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-6">
        <div className="flex min-w-0 items-start gap-5">
          <Avatar id={rec.patient_id} name={patient.full_name ?? rec.patient_id} size={88} tag />
          <div className="min-w-0">
            <p className="text-sm font-medium text-primary">Clinician view · Nutrition Service</p>
            <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight sm:text-4xl">{patient.full_name ?? "Unnamed patient"}</h1>
            <p className="mt-1 text-muted-foreground">
              {[profile?.sex === "F" ? "Female" : profile?.sex === "M" ? "Male" : null,
                patient.lives_with ? `Lives with: ${patient.lives_with}` : null].filter(Boolean).join(" · ")}
            </p>
            {profile?.label && <SyntheticBadge synthetic={profile.synthetic} label={profile.label} className="mt-2" />}
          </div>
        </div>
        {flags && flags.length > 0 && (
          <div className="flex flex-col gap-1.5">
            <RuleRing flags={flags} />
            <p className="max-w-64 text-xs text-muted-foreground">Rule results, not a risk score. The dietitian decides.</p>
          </div>
        )}
      </div>
      <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-4 border-t pt-5 sm:grid-cols-3 lg:grid-cols-6">
        <Stat label="Age">{c.age == null ? "—" : <><CountUp value={c.age} /> y</>}</Stat>
        <Stat label="File">{patient.patient_file ?? "—"}</Stat>
        <Stat label="Visit">{fmtDate(patient.visit_date)}</Stat>
        <Stat label="BMI" note="kg/m²">{c.bmi == null ? "—" : <CountUp value={c.bmi} decimals={1} />}</Stat>
        <Stat label="Weight" note={body.weight_6m_ago_kg ? `was ${body.weight_6m_ago_kg} (recalled)` : undefined}>
          {body.weight_kg == null ? "—" : <><CountUp value={body.weight_kg} decimals={body.weight_kg % 1 ? 1 : 0} /> kg</>}
        </Stat>
        <Stat label="Change 6 mo">
          {c.weight_change_pct_6m == null ? "—"
            : <CountUp value={c.weight_change_pct_6m} decimals={1}
                format={(n) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(n).toFixed(1)}%`} />}
        </Stat>
      </dl>
    </header>
  );
}
