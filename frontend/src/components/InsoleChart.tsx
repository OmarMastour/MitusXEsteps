import type { ReactNode } from "react";
import { useReducedMotion } from "motion/react";
import {
  Area, Bar, CartesianGrid, ComposedChart, Line, ReferenceArea, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis,
  type TooltipProps,
} from "recharts";
import type { InsoleDay, InsoleResponse } from "@/types";
import { fmtDate, fmtNum, fmtPct } from "@/lib/utils";

// Validated with the dataviz palette checker (lightness, chroma, CVD separation).
// The lighter bar colour is < 3:1 on white, so a full data table is provided below the charts.
// Colours are CSS variables, so the dark theme swaps them (see index.css).
const C = {
  daily: "var(--chart-daily)",
  trend: "var(--chart-trend)",
  grid: "var(--chart-grid)",
  axis: "var(--muted-foreground)",
  threshold: "var(--muted-foreground)",
  fall: "var(--strong)",
  visit: "var(--primary)",
  window: "var(--primary)",
  band: "var(--chart-band)",
};

const STATUS_TEXT: Record<InsoleDay["status"], string> = {
  valid: "",
  short_wear: "Short wear day: excluded (unreliable)",
  not_worn: "Insole not worn: no data",
};

type Ref = { steps: number | null; gait: number | null; winStart: string | null; winEnd: string | null; baseEnd: string | null };

function delta(v: number | null, ref: number | null, digits: number, pct: boolean) {
  if (v == null || ref == null || ref === 0) return null;
  const d = pct ? ((v - ref) / ref) * 100 : v - ref;
  return `${d >= 0 ? "+" : "−"}${Math.abs(d).toFixed(digits)}${pct ? "%" : " m/s"}`;
}

function DayTooltip({ active, payload, refs }: TooltipProps<number, string> & { refs?: Ref }) {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload as InsoleDay;
  const inWindow = refs?.winStart && refs.winEnd && d.date >= refs.winStart && d.date <= refs.winEnd;
  const inBaseline = refs?.baseEnd && d.date <= refs.baseEnd;
  const row = (k: string, v: string) => (
    <div className="flex justify-between gap-6"><span className="text-muted-foreground">{k}</span><span className="font-medium tabular-nums">{v}</span></div>
  );
  return (
    <div className="min-w-56 rounded-md border bg-card p-3 text-sm shadow-lg">
      <p className="mb-1.5 flex items-center justify-between gap-3 font-semibold">
        {fmtDate(d.date)}
        {(inWindow || inBaseline) && (
          <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
            {inWindow ? "7 days to visit" : "Baseline"}
          </span>
        )}
      </p>
      {d.status !== "valid" && <p className="mb-1.5 text-xs font-medium text-muted-foreground">{STATUS_TEXT[d.status]}</p>}
      {d.status === "valid" ? (
        <>
          {row("Steps", fmtNum(d.steps))}
          {refs?.steps != null && delta(d.steps, refs.steps, 0, true) && row("  vs baseline median", delta(d.steps, refs.steps, 0, true)!)}
          {row("7-day median", fmtNum(d.steps_median_7d))}
          {row("Gait speed", `${fmtNum(d.gait_speed_m_s, 2)} m/s`)}
          {refs?.gait != null && delta(d.gait_speed_m_s, refs.gait, 2, false) && row("  vs baseline median", delta(d.gait_speed_m_s, refs.gait, 2, false)!)}
          {row("Walking", `${fmtNum(d.walking_min)} min`)}
          {row("Step length", `${fmtNum(d.avg_step_length_cm)} cm`)}
        </>
      ) : d.status === "short_wear" ? (
        <>
          {row("Raw steps", fmtNum(d.raw_steps))}
          {row("Raw gait speed", `${fmtNum(d.raw_gait_speed_m_s, 2)} m/s`)}
        </>
      ) : null}
      {row("Worn", d.worn_h == null ? "—" : `${d.worn_h} h`)}
      {d.event && <p className="mt-2 border-t pt-2 font-medium">Event: {d.event}</p>}
    </div>
  );
}

function Tile({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="rounded-md border bg-card px-4 py-3">
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-1 text-xl font-semibold tabular-nums">{value}</p>
      <p className="text-xs text-muted-foreground">{sub}</p>
    </div>
  );
}

function LegendItem({ swatch, label }: { swatch: ReactNode; label: string }) {
  return <li className="flex items-center gap-2">{swatch}<span>{label}</span></li>;
}

export function InsoleChart({ data, visitDate }: { data: InsoleResponse; visitDate: string | null }) {
  const { series, summary } = data;
  const reduce = useReducedMotion();
  if (!summary || series.length === 0) {
    return <p className="rounded-md bg-muted p-4 text-sm">No insole data for this patient.</p>;
  }
  const { baseline: b, window: w } = summary;
  // Same condition as rule R3: a baseline only counts if it ends before the visit week starts.
  const baselineOk = !!(b.end && w.start && b.end < w.start);
  const falls = summary.events.filter((e) => /fall/i.test(e.event));
  const gaitCut = data.thresholds?.gait_speed_m_s ?? 0.8;
  const personalLine = data.thresholds?.gait_personal_line_m_s ?? null;
  const drop = data.thresholds?.gait_drop_m_s ?? 0.1;

  const xAxis = (
    <XAxis
      dataKey="date"
      tickFormatter={(v: string) => fmtDate(v, true)}
      interval={13}
      tick={{ fill: C.axis, fontSize: 12 }}
      tickLine={false}
      axisLine={{ stroke: C.grid }}
      minTickGap={8}
    />
  );
  const refs: Ref = baselineOk
    ? { steps: b.median_steps, gait: b.median_gait_m_s, winStart: w.start, winEnd: w.end, baseEnd: b.end }
    : { steps: null, gait: null, winStart: w.start, winEnd: w.end, baseEnd: null };
  const tooltip = <Tooltip content={<DayTooltip refs={refs} />} cursor={{ stroke: C.axis, strokeOpacity: 0.35, strokeWidth: 1 }} />;
  const markers = [
    baselineOk && (
      <ReferenceArea key="base" x1={b.start ?? undefined} x2={b.end ?? undefined} fill={C.band} fillOpacity={0.08}
        label={{ value: "Baseline", position: "insideTopLeft", fill: C.axis, fontSize: 11, fontWeight: 600 }} />
    ),
    <ReferenceArea key="win" x1={w.start ?? undefined} x2={w.end ?? undefined} fill={C.window} fillOpacity={0.1} ifOverflow="extendDomain" />,
    ...falls.map((f) => (
      <ReferenceLine key={f.date} x={f.date} stroke={C.fall} strokeWidth={2} strokeDasharray="4 3"
        label={{ value: `Fall ${fmtDate(f.date, true)}`, position: "insideTopRight", fill: C.fall, fontSize: 12, fontWeight: 600 }} />
    )),
    visitDate && (
      <ReferenceLine key="visit" x={visitDate} stroke={C.visit} strokeWidth={1.5}
        label={{ value: "Visit", position: "insideTopLeft", fill: C.visit, fontSize: 12, fontWeight: 600 }} />
    ),
  ];

  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {baselineOk ? (
          <Tile label="Baseline" value={`${b.median_steps?.toLocaleString("en-GB") ?? "—"} steps`}
            sub={`${b.median_gait_m_s ?? "—"} m/s · ${fmtDate(b.start, true)}–${fmtDate(b.end, true)}, ${b.valid_days} valid days`} />
        ) : (
          <Tile label="Baseline" value="Not available"
            sub={`Too few days worn ≥ 8 h before the visit week (${b.valid_days} valid days in all)`} />
        )}
        <Tile label="7 days to visit" value={`${fmtNum(w.median_steps)} steps`}
          sub={`${w.median_gait_m_s ?? "—"} m/s · ${fmtDate(w.start, true)}–${fmtDate(w.end, true)}, ${w.valid_days} valid days`} />
        <Tile label="Change vs baseline"
          value={!baselineOk || summary.gait_change_m_s == null ? "—" : `${summary.gait_change_m_s > 0 ? "+" : "−"}${Math.abs(summary.gait_change_m_s)} m/s`}
          sub={baselineOk ? `gait speed · steps ${fmtPct(summary.steps_change_pct)} (medians)` : "no baseline to compare with"} />
        <Tile label="Missing data" value={`${summary.not_worn_days.length + summary.short_wear_days.length} days`}
          sub={`${summary.not_worn_days.length} not worn · ${summary.short_wear_days.length} short wear (<8 h)`} />
      </div>

      <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted-foreground" aria-label="Chart legend">
        <LegendItem swatch={<span className="h-3 w-2 rounded-sm" style={{ background: C.daily }} />} label="Steps per day" />
        <LegendItem swatch={<span className="h-2.5 w-5 rounded-sm border-t-2" style={{ borderColor: C.trend, background: "linear-gradient(var(--chart-trend), transparent)", opacity: 0.9 }} />} label="7-day rolling median" />
        {baselineOk && <LegendItem swatch={<span className="h-3 w-5 rounded-sm" style={{ background: C.band, opacity: 0.25 }} />} label="Baseline (first 28 valid days)" />}
        <LegendItem swatch={<span className="h-3 w-5 rounded-sm" style={{ background: C.window, opacity: 0.2 }} />} label="7 days to visit" />
        <LegendItem swatch={<span className="h-3 w-0 border-l-2 border-dashed" style={{ borderColor: C.fall }} />} label="Fall (event log)" />
        <LegendItem swatch={<span className="text-xs">▯</span>} label="Gap = not worn or short wear, not zero" />
      </ul>

      <figure aria-labelledby="steps-cap">
        <figcaption id="steps-cap" className="mb-1 text-sm font-semibold">Steps per day</figcaption>
        <div className="h-56" role="img" aria-label={`Daily steps from ${fmtDate(summary.first_date)} to ${fmtDate(summary.last_date)}. Baseline median ${fmtNum(b.median_steps)}, 7 days to visit median ${fmtNum(w.median_steps)}.`}>
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={series} syncId="insole" margin={{ top: 18, right: 12, left: 0, bottom: 0 }} barCategoryGap={1}>
              <defs>
                <linearGradient id="trend-fill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--chart-trend)" stopOpacity={0.28} />
                  <stop offset="100%" stopColor="var(--chart-trend)" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} stroke={C.grid} />
              {xAxis}
              <YAxis width={52} tick={{ fill: C.axis, fontSize: 12 }} tickLine={false} axisLine={false}
                tickFormatter={(v: number) => v.toLocaleString("en-GB")} />
              {tooltip}
              {markers}
              <Bar dataKey="steps" fill={C.daily} radius={[3, 3, 0, 0]} maxBarSize={8} isAnimationActive={false} name="Steps" />
              <Area dataKey="steps_median_7d" stroke={C.trend} strokeWidth={2} fill="url(#trend-fill)" connectNulls={false}
                dot={false} activeDot={{ r: 4, stroke: "var(--card)", strokeWidth: 2 }} type="monotone"
                isAnimationActive={!reduce} animationDuration={900} name="7-day median" />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </figure>

      <figure aria-labelledby="gait-cap">
        <figcaption id="gait-cap" className="mb-1 text-sm font-semibold">Gait speed (m/s)</figcaption>
        <div className="h-52" role="img" aria-label={`Gait speed per day. Baseline median ${fmtNum(b.median_gait_m_s, 2)} m/s, 7 days to visit median ${fmtNum(w.median_gait_m_s, 2)} m/s. Reference lines at ${personalLine ?? "—"} m/s (baseline minus ${drop} m/s) and ${gaitCut} m/s (EWGSOP2).`}>
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={series} syncId="insole" margin={{ top: 18, right: 12, left: 0, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke={C.grid} />
              {xAxis}
              <YAxis width={52} domain={[0.5, 1.2]} ticks={[0.6, 0.8, 1.0, 1.2]} tick={{ fill: C.axis, fontSize: 12 }}
                tickLine={false} axisLine={false} tickFormatter={(v: number) => v.toFixed(1)} />
              {tooltip}
              {markers}
              {personalLine != null && (
                <ReferenceLine y={personalLine} stroke={C.threshold} strokeDasharray="2 3"
                  label={{ value: `${personalLine} m/s · baseline −${drop.toFixed(2)}`, position: "insideBottomLeft", fill: C.axis, fontSize: 12 }} />
              )}
              <ReferenceLine y={gaitCut} stroke={C.threshold} strokeDasharray="6 4"
                label={{ value: `${gaitCut} m/s · EWGSOP2 (4 m test)`, position: "insideTopLeft", fill: C.axis, fontSize: 12 }} />
              <Line dataKey="gait_speed_m_s" stroke={C.trend} strokeWidth={2} connectNulls={false}
                dot={{ r: 1.5, fill: C.trend, strokeWidth: 0 }} activeDot={{ r: 4, stroke: "var(--card)", strokeWidth: 2 }}
                isAnimationActive={!reduce} animationDuration={900} name="Gait speed" />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </figure>

      <details className="text-sm">
        <summary className="font-medium text-primary">Show data table ({series.length} days)</summary>
        <div className="mt-3 max-h-80 overflow-auto rounded-md border">
          <table className="w-full text-left tabular-nums">
            <caption className="sr-only">Daily insole data</caption>
            <thead className="sticky top-0 bg-muted">
              <tr>{["Date", "Worn (h)", "Steps", "7-day median", "Gait (m/s)", "Status / event"].map((h) => <th key={h} scope="col" className="px-3 py-2 font-medium">{h}</th>)}</tr>
            </thead>
            <tbody>
              {series.map((d) => (
                <tr key={d.date} className="border-t">
                  <th scope="row" className="px-3 py-1.5 font-normal">{fmtDate(d.date)}</th>
                  <td className="px-3 py-1.5">{d.worn_h ?? "—"}</td>
                  <td className="px-3 py-1.5">{d.status === "valid" ? fmtNum(d.steps) : d.raw_steps != null ? `(${fmtNum(d.raw_steps)})` : "—"}</td>
                  <td className="px-3 py-1.5">{fmtNum(d.steps_median_7d)}</td>
                  <td className="px-3 py-1.5">{d.status === "valid" ? fmtNum(d.gait_speed_m_s, 2) : d.raw_gait_speed_m_s != null ? `(${fmtNum(d.raw_gait_speed_m_s, 2)})` : "—"}</td>
                  <td className="px-3 py-1.5">{[STATUS_TEXT[d.status], d.event].filter(Boolean).join(" · ")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
