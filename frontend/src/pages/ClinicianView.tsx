import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, CheckCircle2, Footprints, Info } from "lucide-react";
import { api } from "@/api";
import { useApi } from "@/lib/useApi";
import { PatientHeader } from "@/components/PatientHeader";
import { FlagCard } from "@/components/FlagCard";
import { InsoleChart } from "@/components/InsoleChart";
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
    return <p className="p-6 text-muted-foreground" aria-live="polite">Loading patient…</p>;
  }

  const active = flags.data.filter((f) => f.status !== "not_fired");
  const quiet = flags.data.filter((f) => f.status === "not_fired");
  const onDecided = (n: string) => {
    localStorage.setItem(NAME_KEY, n);
    setName(n);
    void flags.reload();
  };

  return (
    <div className="flex flex-col gap-6">
      <Link to="/patients" className="inline-flex items-center gap-1.5 self-start text-sm font-medium text-primary underline-offset-4 hover:underline">
        <ArrowLeft className="size-4" aria-hidden />All patients
      </Link>
      <PatientHeader rec={form.data} profile={profile.data} />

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
            {active.map((r) => <FlagCard key={r.id} result={r} defaultName={name} onDecided={onDecided} />)}
            {quiet.length > 0 && (
              <ul className="flex flex-col gap-1 rounded-lg border bg-card px-5 py-3 text-sm">
                {quiet.map((r) => (
                  <li key={r.id} className="flex items-center gap-2">
                    <CheckCircle2 className="size-4 text-primary" aria-hidden />
                    <span><span className="font-medium">{r.rule_id} · {r.title}</span>: checked, not raised</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="insole-title" className="rounded-lg border bg-card p-5 shadow-[0_1px_2px_rgba(20,33,43,0.05)] sm:p-6">
            <div className="mb-4 flex items-start gap-3">
              <Footprints className="mt-1 size-5 text-muted-foreground" aria-hidden />
              <div>
                <h2 id="insole-title" className="text-xl font-semibold">Smart insole</h2>
                <p className="text-sm text-muted-foreground">
                  Only days worn ≥ 8 h count. Hover a day for exact values and events.
                </p>
              </div>
            </div>
            <InsoleChart data={insole.data} visitDate={form.data.form.patient.visit_date} />
          </section>
        </div>

        <aside className="flex min-w-0 flex-col gap-6" aria-label="Notes and records">
          <DietitianPanel rec={form.data} onSaved={(r) => form.setData(r)} />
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
