import { CircleHelp, MoveRight, TrendingDown, TrendingUp } from "lucide-react";
import type { RecoveryTrend } from "@/types";
import { cn, fmtDate } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";

const STATUS = {
  recovering: { label: "Recovering", icon: TrendingUp, cls: "border-success/40 text-success" },
  stalled: { label: "Stalled", icon: MoveRight, cls: "border-review/40 text-review-fg" },
  declining: { label: "Declining", icon: TrendingDown, cls: "border-strong/40 text-strong-fg" },
  not_enough_data: { label: "Not enough data", icon: CircleHelp, cls: "text-muted-foreground" },
} as const;

const signed = (n: number, d = 0) => `${n >= 0 ? "+" : "−"}${Math.abs(n).toLocaleString("en-GB", { maximumFractionDigits: d, minimumFractionDigits: d })}`;

function eta(e: RecoveryTrend["eta_steps"]) {
  if (!e) return "no estimate (not improving)";
  if (e.reached) return "already back at baseline";
  if (e.beyond_a_year) return "more than a year at this pace";
  return `around ${fmtDate(e.date)} (≈ ${Math.round(e.weeks ?? 0)} weeks)`;
}

/** Weekly medians since the last fall, slope and an indicative date back to baseline. Never feeds a rule. */
export function RecoveryCard({ trend }: { trend: RecoveryTrend }) {
  const st = STATUS[trend.status as keyof typeof STATUS];
  const Icon = st.icon;
  const weeks = trend.weeks ?? [];
  const max = Math.max(1, trend.baseline_steps ?? 0, ...weeks.map((w) => w.median_steps));
  const W = 280, H = 70, bw = Math.min(24, (W - 8) / Math.max(1, weeks.length) - 4);
  return (
    <section aria-labelledby="recovery-title" className="mt-6 rounded-xl border bg-muted/40 p-4 sm:p-5" data-recovery={trend.status}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id="recovery-title" className="font-semibold">Recovery since the fall{trend.fall_date ? ` on ${fmtDate(trend.fall_date)}` : ""}</h3>
        <Badge variant="outline" className={cn("bg-card", st.cls)}><Icon aria-hidden />{st.label}</Badge>
      </div>
      {trend.status === "not_enough_data" ? (
        <p className="mt-2 text-sm text-muted-foreground">{trend.caveat}</p>
      ) : (
        <div className="mt-3 grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
          <dl className="grid gap-2 text-sm">
            <div><dt className="inline text-muted-foreground">Steps: </dt>
              <dd className="inline font-medium tabular-nums">{signed(trend.steps_slope_per_week ?? 0)}/day each week ({signed(trend.steps_slope_pct_per_week ?? 0, 1)}% of baseline)</dd></div>
            <div><dt className="inline text-muted-foreground">Gait speed: </dt>
              <dd className="inline font-medium tabular-nums">{signed(trend.gait_slope_m_s_per_week ?? 0, 3)} m/s each week</dd></div>
            <div><dt className="inline text-muted-foreground">Back to baseline steps: </dt><dd className="inline font-medium">{eta(trend.eta_steps)}</dd></div>
            <div><dt className="inline text-muted-foreground">Back to baseline gait: </dt><dd className="inline font-medium">{eta(trend.eta_gait)}</dd></div>
          </dl>
          <svg width={W} height={H + 16} viewBox={`0 0 ${W} ${H + 16}`} role="img" className="max-w-full"
            aria-label={`Weekly median steps since the fall: ${weeks.map((w) => `week ${w.week} ${Math.round(w.median_steps)}`).join(", ")}${trend.baseline_steps ? `; baseline ${Math.round(trend.baseline_steps)}` : ""}.`}>
            {weeks.map((w, i) => {
              const h = (w.median_steps / max) * (H - 4);
              const x = 4 + i * (bw + 4);
              return (
                <g key={w.week}>
                  <rect x={x} y={H - h} width={bw} height={h} rx="3" fill="var(--chart-daily)" />
                  <text x={x + bw / 2} y={H + 12} textAnchor="middle" fontSize="10" fill="var(--muted-foreground)">{w.week}</text>
                </g>
              );
            })}
            {trend.baseline_steps != null && (
              <>
                <line x1="0" x2={W} y1={H - (trend.baseline_steps / max) * (H - 4)} y2={H - (trend.baseline_steps / max) * (H - 4)}
                  stroke="var(--foreground)" strokeDasharray="4 3" strokeWidth="1.25" />
                <text x={W - 2} y={H - (trend.baseline_steps / max) * (H - 4) - 4} textAnchor="end" fontSize="10" fill="var(--muted-foreground)">baseline</text>
              </>
            )}
          </svg>
        </div>
      )}
      {trend.status !== "not_enough_data" && <p className="mt-3 text-xs text-muted-foreground">Weeks since the fall (x axis), median steps per day (bars). {trend.caveat}</p>}
    </section>
  );
}
