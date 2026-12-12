import { useId } from "react";
import { fmtDate } from "@/lib/utils";

type Point = { date: string; steps: number | null };

/**
 * 90-day steps sparkline. One series, so no legend; gaps (insole not worn or worn < 8 h) stay gaps.
 * Falls are marked with a red line and a triangle; the caption names them in words, so the
 * marker never relies on colour alone.
 */
export function Sparkline({ series, falls, height = 44 }: { series: Point[]; falls: string[]; height?: number }) {
  const gid = useId().replace(/:/g, "");
  const W = 240, H = height, pad = 3;
  const n = series.length;
  if (n === 0) {
    return <p className="text-sm text-muted-foreground">No insole data.</p>;
  }
  const max = Math.max(1, ...series.map((p) => p.steps ?? 0));
  const x = (i: number) => pad + (i / Math.max(1, n - 1)) * (W - 2 * pad);
  const y = (v: number) => H - pad - (v / max) * (H - 2 * pad - 6);

  // Split into runs of consecutive valid days so missing days are drawn as gaps.
  const runs: { i: number; v: number }[][] = [];
  let cur: { i: number; v: number }[] = [];
  series.forEach((p, i) => {
    if (p.steps == null) { if (cur.length) runs.push(cur); cur = []; }
    else cur.push({ i, v: p.steps });
  });
  if (cur.length) runs.push(cur);

  const line = (r: { i: number; v: number }[]) => r.map((p, k) => `${k ? "L" : "M"}${x(p.i).toFixed(1)},${y(p.v).toFixed(1)}`).join("");
  const area = (r: { i: number; v: number }[]) =>
    `${line(r)}L${x(r[r.length - 1].i).toFixed(1)},${H - pad}L${x(r[0].i).toFixed(1)},${H - pad}Z`;
  const idx = (d: string) => series.findIndex((p) => p.date === d);
  const first = series[0].date, last = series[n - 1].date;

  return (
    <figure className="flex flex-col gap-1">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full overflow-visible" role="img"
        aria-label={`Steps per day from ${fmtDate(first)} to ${fmtDate(last)}. Gaps are days without usable insole data.${falls.length ? ` Falls: ${falls.map((f) => fmtDate(f)).join(", ")}.` : ""}`}>
        <defs>
          <linearGradient id={`spark-${gid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--color-primary)" stopOpacity="0.22" />
            <stop offset="1" stopColor="var(--color-primary)" stopOpacity="0" />
          </linearGradient>
        </defs>
        <line x1={pad} x2={W - pad} y1={H - pad} y2={H - pad} stroke="var(--color-border)" strokeWidth="1" />
        {runs.map((r, k) => (
          <g key={k}>
            {r.length > 1 && <path d={area(r)} fill={`url(#spark-${gid})`} />}
            {r.length > 1
              ? <path d={line(r)} fill="none" stroke="var(--color-primary)" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" />
              : <circle cx={x(r[0].i)} cy={y(r[0].v)} r="1.5" fill="var(--color-primary)" />}
          </g>
        ))}
        {falls.map((f) => {
          const i = idx(f);
          if (i < 0) return null;
          const fx = x(i);
          return (
            <g key={f}>
              <line x1={fx} x2={fx} y1={2} y2={H - pad} stroke="var(--color-strong)" strokeWidth="1.25" strokeDasharray="2 2" />
              <path d={`M${fx - 4},${H - pad + 1}L${fx + 4},${H - pad + 1}L${fx},${H - pad - 6}Z`} fill="var(--color-strong)" stroke="var(--color-card)" strokeWidth="1" />
            </g>
          );
        })}
      </svg>
      <figcaption className="flex flex-wrap items-center justify-between gap-x-3 text-xs text-muted-foreground">
        <span>Steps/day, own scale (peak {Math.round(max).toLocaleString("en-GB")}) · {fmtDate(first, true)} – {fmtDate(last, true)}</span>
        {falls.length > 0 && (
          <span className="inline-flex items-center gap-1 font-medium text-strong-fg">
            <svg width="9" height="8" viewBox="0 0 9 8" aria-hidden><path d="M0,8L9,8L4.5,0Z" fill="var(--color-strong)" /></svg>
            {falls.length === 1 ? "Fall" : "Falls"} {falls.map((f) => fmtDate(f, true)).join(", ")}
          </span>
        )}
      </figcaption>
    </figure>
  );
}
