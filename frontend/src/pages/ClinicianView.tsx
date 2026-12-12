import { lazy, Suspense, useState } from "react";
import { motion } from "motion/react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, CheckCircle2, Footprints, Info } from "lucide-react";
import { api } from "@/api";
import { useApi } from "@/lib/useApi";
import { PatientHeader } from "@/components/PatientHeader";
import { FlagCard } from "@/components/FlagCard";
import { useToast } from "@/components/Toaster";
import { Margins, NearBadge } from "@/components/Margins";
import { RecoveryCard } from "@/components/RecoveryCard";
import { ProteinCard } from "@/components/ProteinCard";
import type { RuleResult } from "@/types";

// Charts (Recharts) load in their own chunk, after the flags are on screen.
const InsoleChart = lazy(() => import("@/components/InsoleChart").then((m) => ({ default: m.InsoleChart })));
const SEVERITY = { strong: 3, review: 2, insufficient_data: 1 } as const;

function ClinicianSkeleton() {
  return (
    <div className="flex flex-col gap-6" aria-hidden>
      <div className="flex items-center gap-5 rounded-2xl border bg-card p-7">
        <div className="skeleton size-22 rounded-full" />
        <div className="flex flex-1 flex-col gap-3"><div className="skeleton h-8 w-1/3" /><div className="skeleton h-4 w-1/4" /></div>
        <div className="skeleton size-26 rounded-full" />
      </div>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_26rem]">
        <div className="flex flex-col gap-4">{[0, 1, 2].map((i) => <div key={i} className="skeleton h-44 w-full rounded-xl" />)}</div>
        <div className="skeleton h-80 w-full rounded-xl" />
      </div>
    </div>
  );
}
import { FormAnswers } from "@/components/FormAnswers";
import { DnaReportCard } from "@/components/DnaReportCard";
import { DietitianPanel } from "@/components/DietitianPanel";

const NAME_KEY = "mitus.dietitianName";

export default function ClinicianView() {
  const { patientId = "" } = useParams();
  const form = useApi(() => api.getForm(patientId), [patientId]);
  const flags = useApi(() => api.getFlags(patientId), [patientId]);
  const insole = useApi(() => api.getInsole(patientId), [patientId]);
  const profile = useApi(() => api.getProfile(patientId), [patientId]);
  const [name, setName] = useState(() => localStorage.getItem(NAME_KEY) ?? "");
  const toast = useToast();

  const error = form.error ?? flags.error ?? insole.error;
  if (error) {
    return (
      <div role="alert" className="rounded-lg border border-destructive/40 bg-card p-6">
        <p className="font-semibold text-destructive">Could not load patient {patientId}.</p>
        <p className="mt-1 text-sm text-muted-foreground">{error.message}. Is the API running on :8000?</p>
      </div>
    );
  }
  if (!form.data || !flags.data || !insole.data) {
    return (
      <>
        <p className="sr-only" aria-live="polite">Loading patient…</p>
        <ClinicianSkeleton />
      </>
    );
  }

  // Most severe first (strong, review, not enough data); ties keep rule order.
  const active = flags.data.filter((f) => f.status !== "not_fired")
    .sort((a, b) => SEVERITY[b.flag!.level] - SEVERITY[a.flag!.level]);
  const quiet = flags.data.filter((f) => f.status === "not_fired");
  const onDecided = (n: string, action: "accept" | "dismiss", r: RuleResult) => {
    localStorage.setItem(NAME_KEY, n);
    setName(n);
    void flags.reload();
    toast({
      title: `Decision saved: ${r.rule_id} ${action === "accept" ? "accepted" : "dismissed"}`,
      body: `Recorded with your note, by ${n}. The audit trail keeps every decision.`,
    });
  };

  return (
    <div className="flex flex-col gap-6">
      <Link to="/patients" className="inline-flex items-center gap-1.5 self-start text-sm font-medium text-primary underline-offset-4 hover:underline">
        <ArrowLeft className="size-4" aria-hidden />All patients
      </Link>
      <PatientHeader rec={form.data} profile={profile.data} flags={flags.data} />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_26rem]">
        <div className="flex min-w-0 flex-col gap-6">
          <section aria-labelledby="flags-title" className="flex flex-col gap-4">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <h2 id="flags-title" className="text-xl font-semibold">Suggested for dietitian review</h2>
                <p className="text-sm text-muted-foreground">
                  Rules evaluated now from the form and insole data. The app suggests; you decide. Nothing happens automatically.
                </p>
              </div>
              <p className="text-sm font-medium" aria-live="polite">{active.length} of {flags.data.length} rules raised</p>
            </div>
            {active.map((r, i) => (
              // Flag cards slide in one after another, most severe first.
              <motion.div key={r.id} initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.35, ease: "easeOut", delay: 0.1 + i * 0.1 }}>
                <FlagCard result={r} defaultName={name} onDecided={onDecided} />
              </motion.div>
            ))}
            {quiet.length > 0 && (
              <ul className="flex flex-col gap-3 rounded-xl border bg-card px-5 py-4 text-sm">
                {quiet.map((r) => (
                  <li key={r.id} className="flex flex-col gap-1.5">
                    <span className="flex flex-wrap items-center gap-2">
                      <CheckCircle2 className="size-4 text-primary" aria-hidden />
                      <span><span className="font-medium">{r.rule_id} · {r.title}</span>: checked, not raised</span>
                      {r.near_threshold && <NearBadge />}
                    </span>
                    {r.near_threshold && <div className="pl-6"><Margins margins={r.margins.filter((m) => m.near)} /></div>}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="insole-title" className="rounded-xl border bg-card p-5 shadow-soft sm:p-6">
            <div className="mb-4 flex items-start gap-3">
              <Footprints className="mt-1 size-5 text-muted-foreground" aria-hidden />
              <div>
                <h2 id="insole-title" className="text-xl font-semibold">Smart insole</h2>
                <p className="text-sm text-muted-foreground">
                  Only days worn ≥ 8 h count. Hover a day for exact values and events.
                </p>
              </div>
            </div>
            <Suspense fallback={<div className="flex flex-col gap-4" aria-hidden><div className="skeleton h-20 w-full" /><div className="skeleton h-56 w-full" /><div className="skeleton h-52 w-full" /></div>}>
              <InsoleChart data={insole.data} visitDate={form.data.form.patient.visit_date} />
            </Suspense>
            {insole.data.recovery && insole.data.recovery.status !== "no_fall" && <RecoveryCard trend={insole.data.recovery} />}
          </section>
        </div>

        <aside className="flex min-w-0 flex-col gap-6" aria-label="Notes and records">
          <DietitianPanel rec={form.data} onSaved={(r) => {
            form.setData(r);
            toast({ title: r.dietitian.signed_off ? "Section 5 saved and signed off" : "Section 5 saved" });
          }} />
          <ProteinCard patientId={patientId} />
          <FormAnswers rec={form.data} />
          <DnaReportCard patientId={patientId} />
          <p className="flex items-start gap-2 px-1 text-xs text-muted-foreground">
            <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            Thresholds are not clinically validated for this clinic. See DECISIONS.md.{" "}
            <Link to={`/intake?patient=${patientId}`} className="text-primary underline-offset-4 hover:underline">Edit patient form</Link>
            {patientId === "ZFC-0417" && (
              <>{" · "}<Link to="/simulation/hedi" className="text-primary underline-offset-4 hover:underline">Patient journey simulation</Link></>
            )}
          </p>
        </aside>
      </div>
    </div>
  );
}
