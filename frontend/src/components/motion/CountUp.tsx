import { useEffect, useRef } from "react";
import { animate, useReducedMotion } from "motion/react";

/** Counts from 0 to `value` once. Shows the final value straight away under reduced motion. */
export function CountUp({ value, decimals = 0, duration = 0.8, format }: {
  value: number; decimals?: number; duration?: number; format?: (n: number) => string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const reduce = useReducedMotion();
  const fmt = format ?? ((n: number) => n.toLocaleString("en-GB", { minimumFractionDigits: decimals, maximumFractionDigits: decimals }));

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (reduce) { el.textContent = fmt(value); return; }
    const controls = animate(0, value, { duration, ease: "easeOut", onUpdate: (v) => { el.textContent = fmt(v); } });
    return () => controls.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, reduce]);

  // The final value is in the DOM from the first render (screen readers, no-JS snapshots).
  return <span ref={ref}>{fmt(value)}</span>;
}
