import { useState } from "react";
import { motion } from "motion/react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Check, CircleHelp, FileText, Footprints, X } from "lucide-react";
import { api } from "@/api";
import type { RuleResult } from "@/types";
import { cn, fmtDateTime } from "@/lib/utils";
import { LEVEL } from "@/lib/levels";
import { Margins, NearBadge } from "@/components/Margins";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";


const decisionSchema = z.object({
  note: z.string().trim().min(3, "A short note is required (at least 3 characters)"),
  dietitian_name: z.string().trim().min(2, "Your name is required"),
});
type DecisionValues = z.infer<typeof decisionSchema>;

const LABELS: Record<string, string> = {
  weight_today_kg: "Weight today (kg)", weight_6m_ago_kg: "Weight 6 months ago (kg)", weight_6m_ago_source: "6-month weight source", change_kg: "Change (kg)",
  change_pct: "Change (%)", unplanned_box_ticked: "“Unplanned weight loss” ticked",
  meals_per_day: "Meals per day", appetite: "Appetite", protein_total_per_week: "Protein servings / week",
  chewing_problems: "Chewing problems", chewing_details: "Chewing details", criteria_met: "Criteria met",
  window: "Recent window", valid_days_in_window: "Valid days in window", window_median_steps: "Median steps (window)",
  window_median_gait_m_s: "Median gait speed (window, m/s)", baseline: "Baseline period",
  baseline_valid_days: "Baseline valid days", baseline_median_steps: "Median steps (baseline)",
  baseline_median_gait_m_s: "Median gait speed (baseline, m/s)", steps_change_pct: "Steps change (%)",
  gait_change_m_s: "Gait speed change (m/s)", gait_drop_criterion_met: "Gait ≥ 0.10 m/s below baseline",
  gait_criterion_met: "Gait ≤ 0.8 m/s (EWGSOP2)", steps_criterion_met: "Steps ≥ 30% below baseline", recent_fall: "Recent fall",
  meals_per_day_le_2: "≤ 2 meals a day", appetite_less_than_before: "Appetite less than before",
  protein_lt_7_per_week: "< 7 protein servings / week", eggs: "Eggs", meat: "Meat", fish: "Fish", legumes: "Lentils / beans",
};

function show(v: unknown): string {
  if (v === null || v === undefined) return "not answered";
  if (v === true) return "Yes";
  if (v === false) return "No";
  if (typeof v === "number") return v.toLocaleString("en-GB");
  if (Array.isArray(v)) return v.join("; ");
  if (v === "less") return "less than before";
  return String(v);
}

function Evidence({ data }: { data: Record<string, unknown> }) {
  const rows = Object.entries(data).filter(([k]) => k !== "criteria");
  const criteria = data.criteria as Record<string, boolean | null> | undefined;
  return (
    <div className="flex flex-col gap-3">
      {criteria && (
        <ul className="grid gap-1.5 sm:grid-cols-2" aria-label="Intake criteria">
          {Object.entries(criteria).map(([k, v]) => (
            <li key={k} className="flex items-center gap-2 text-sm">
              {v === true ? <Check className="size-4 text-review" aria-hidden /> : v === false ? <X className="size-4 text-muted-foreground" aria-hidden /> : <CircleHelp className="size-4 text-muted-foreground" aria-hidden />}
              <span>{LABELS[k] ?? k}</span>
              <span className="sr-only">: {v === true ? "met" : v === false ? "not met" : "unknown"}</span>
            </li>
          ))}
        </ul>
      )}
      <dl className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1.5 text-sm">
        {rows.map(([k, v]) =>
          v && typeof v === "object" && !Array.isArray(v) ? (
            <div key={k} className="contents">
              <dt className="text-muted-foreground">{LABELS[k] ?? k}</dt>
              <dd className="text-right font-medium tabular-nums">
                {Object.entries(v as Record<string, unknown>).map(([kk, vv]) => `${LABELS[kk] ?? kk} ${show(vv)}`).join(" · ")}
              </dd>
            </div>
          ) : (
            <div key={k} className="contents">
              <dt className="text-muted-foreground">{LABELS[k] ?? k}</dt>
              <dd className="text-right font-medium tabular-nums">{show(v)}</dd>
            </div>
          ),
        )}
      </dl>
    </div>
  );
}

export function FlagCard({ result, defaultName, onDecided }: {
  result: RuleResult; defaultName: string;
  onDecided: (name: string, action: "accept" | "dismiss", result: RuleResult) => void;
}) {
  const flag = result.flag!;
  const lv = LEVEL[flag.level];
  const Icon = lv.icon;
  const latest = result.decisions[0];
  const [showEvidence, setShowEvidence] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const idp = `flag-${result.rule_id}`;
  const SourceIcon = flag.source.includes("insole") ? Footprints : FileText;

  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<DecisionValues>({
    resolver: zodResolver(decisionSchema),
    values: { note: "", dietitian_name: defaultName },
    resetOptions: { keepDirtyValues: true },
  });

  const submit = (action: "accept" | "dismiss") => handleSubmit(async (v) => {
    setServerError(null);
    try {
      await api.decide(result.id, { action, ...v });
      reset({ note: "", dietitian_name: v.dietitian_name });
      onDecided(v.dietitian_name, action, result);
    } catch (e) {
      setServerError((e as Error).message);
    }
  });

  return (
    <article id={idp} tabIndex={-1} aria-labelledby={`${idp}-title`} className={cn("rounded-xl border border-l-4 bg-card shadow-soft", lv.bar)}>
      <div className="flex flex-col gap-4 p-5 sm:p-6">
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={lv.badge} data-level={flag.level}><Icon aria-hidden />{lv.label}</Badge>
              <Badge variant="outline"><SourceIcon aria-hidden />Source: {flag.source}</Badge>
              {result.near_threshold && <NearBadge />}
            </div>
            <h3 id={`${idp}-title`} className="mt-2 text-base font-semibold">
              <span className="text-muted-foreground">{result.rule_id} · </span>{result.title}
            </h3>
            <p className="text-xs font-medium text-muted-foreground">
              {flag.level === "insufficient_data" ? "Could not be checked" : "Suggested for dietitian review"}
            </p>
          </div>
          {latest && (
            // Keyed on the decision id: a new decision "pops" in (scale only, skipped under reduced motion).
            <motion.span key={latest.id} initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
              transition={{ type: "spring", stiffness: 420, damping: 18 }} className="inline-flex">
              <Badge variant={latest.action === "accept" ? "default" : "muted"}>
                {latest.action === "accept" ? <Check aria-hidden /> : <X aria-hidden />}
                {latest.action === "accept" ? "Accepted" : "Dismissed"} by {latest.dietitian_name}
              </Badge>
            </motion.span>
          )}
        </header>

        <p className="text-[0.95rem] leading-relaxed">{flag.reason}</p>
        {result.margins.length > 0 && (
          <div className="rounded-lg bg-muted/60 px-4 py-3">
            <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">How close to each threshold</p>
            <Margins margins={result.margins} />
          </div>
        )}

        <div>
          <button
            type="button"
            className="text-sm font-medium text-primary underline-offset-4 hover:underline"
            aria-expanded={showEvidence}
            aria-controls={`${idp}-evidence`}
            onClick={() => setShowEvidence((s) => !s)}
          >
            {showEvidence ? "Hide" : "Show"} the numbers
          </button>
          {showEvidence && (
            <div id={`${idp}-evidence`} className="mt-3 rounded-md bg-muted/70 p-4">
              <Evidence data={flag.evidence} />
            </div>
          )}
        </div>

        <form className="grid items-start gap-3 border-t pt-4 md:grid-cols-[minmax(0,1fr)_11rem_auto]" onSubmit={(e) => e.preventDefault()} noValidate>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`${idp}-note`}>Note (required)</Label>
            <Input id={`${idp}-note`} placeholder="Why you accept or dismiss this suggestion"
              aria-invalid={!!errors.note} aria-describedby={errors.note ? `${idp}-note-err` : undefined} {...register("note")} />
            {errors.note && <p id={`${idp}-note-err`} className="text-xs font-medium text-destructive">{errors.note.message}</p>}
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`${idp}-name`}>Dietitian</Label>
            <Input id={`${idp}-name`} autoComplete="name" aria-invalid={!!errors.dietitian_name}
              aria-describedby={errors.dietitian_name ? `${idp}-name-err` : undefined} {...register("dietitian_name")} />
            {errors.dietitian_name && <p id={`${idp}-name-err`} className="text-xs font-medium text-destructive">{errors.dietitian_name.message}</p>}
          </div>
          <div className="flex flex-wrap items-center gap-2 md:mt-[1.375rem]">
            <Button type="button" onClick={submit("accept")} disabled={isSubmitting}><Check aria-hidden />Accept</Button>
            <Button type="button" variant="outline" onClick={submit("dismiss")} disabled={isSubmitting}><X aria-hidden />Dismiss</Button>
          </div>
          {serverError && <p role="alert" className="text-sm font-medium text-destructive md:col-span-3">{serverError}</p>}
        </form>

        {result.decisions.length > 0 && (
          <details className="text-sm">
            <summary className="font-medium text-muted-foreground">Decision history ({result.decisions.length})</summary>
            <ol className="mt-2 flex flex-col gap-2">
              {result.decisions.map((d) => (
                <li key={d.id} className="rounded-md border px-3 py-2">
                  <span className="font-medium">{d.action === "accept" ? "Accepted" : "Dismissed"}</span> by {d.dietitian_name} ·{" "}
                  <time dateTime={d.decided_at} className="text-muted-foreground">{fmtDateTime(d.decided_at)}</time>
                  <p className="mt-0.5 text-muted-foreground">“{d.note}”</p>
                </li>
              ))}
            </ol>
          </details>
        )}
      </div>
    </article>
  );
}
