import { useId, useState } from "react";

/** Before/after image comparison. A native range input drives it, so it works by keyboard and touch. */
export function CompareSlider({ before, after, label }: { before: string; after: string; label: string }) {
  const [pos, setPos] = useState(50);
  const id = useId();
  return (
    <div className="flex flex-col gap-3">
      <div className="relative overflow-hidden rounded-xl border bg-muted" style={{ aspectRatio: "547 / 787" }}>
        <img src={after} alt={`After: ${label}`} className="absolute inset-0 h-full w-full object-cover object-top" loading="lazy" />
        <div className="absolute inset-0 overflow-hidden" style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}>
          <img src={before} alt={`Before: ${label}`} className="h-full w-full object-cover object-top" loading="lazy" />
        </div>
        <div className="pointer-events-none absolute inset-y-0 w-0.5 bg-card shadow-[0_0_0_1px_rgb(0_0_0/0.15)]" style={{ left: `${pos}%` }} aria-hidden />
        <span className="absolute left-3 top-3 rounded-full bg-foreground/80 px-2.5 py-1 text-xs font-semibold text-background">Before</span>
        <span className="absolute right-3 top-3 rounded-full bg-primary px-2.5 py-1 text-xs font-semibold text-primary-foreground">After</span>
      </div>
      <div className="flex items-center gap-3">
        <button type="button" className="min-h-11 rounded-full border px-4 text-sm font-medium hover:bg-muted" onClick={() => setPos(100)}>Before</button>
        <label htmlFor={id} className="sr-only">Compare before and after: {label}</label>
        <input id={id} type="range" min={0} max={100} value={pos} onChange={(e) => setPos(Number(e.target.value))}
          aria-valuetext={`${pos}% before`} className="h-11 flex-1 accent-[var(--primary)]" />
        <button type="button" className="min-h-11 rounded-full border px-4 text-sm font-medium hover:bg-muted" onClick={() => setPos(0)}>After</button>
      </div>
    </div>
  );
}
