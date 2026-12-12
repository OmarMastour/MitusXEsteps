import { forwardRef } from "react";
import { Bean, Beef, Egg, Fish, Minus, Plus } from "lucide-react";
import { cn } from "@/lib/utils";

const ICONS = { egg: Egg, meat: Beef, fish: Fish, bean: Bean } as const;

/** − [n] + : no typing needed for small counts. The number box still accepts typing. */
export const Stepper = forwardRef<HTMLInputElement, {
  id: string;
  label: string;
  value: number | null | undefined;
  onChange: (v: number | null) => void;
  onBlur?: () => void;
  min?: number;
  max?: number;
  icon?: keyof typeof ICONS;
  "aria-describedby"?: string;
  "aria-invalid"?: boolean;
}>(function Stepper({ id, label, value, onChange, onBlur, min = 0, max = 99, icon, ...aria }, ref) {
  const Icon = icon ? ICONS[icon] : null;
  const n = value ?? null;
  const btn = "stepper-btn flex size-10 shrink-0 items-center justify-center rounded-md border border-input bg-card text-foreground hover:bg-muted disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring";
  return (
    <div className="flex items-center gap-2">
      {Icon && <Icon className="stepper-icon size-5 text-primary" aria-hidden />}
      <button type="button" className={btn} aria-label={`One fewer: ${label}`} disabled={n == null || n <= min}
        onClick={() => onChange(Math.max(min, (n ?? 0) - 1))}>
        <Minus className="size-4" aria-hidden />
      </button>
      <input
        ref={ref}
        id={id}
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        value={n ?? ""}
        onChange={(e) => onChange(e.target.value === "" ? null : Number(e.target.value))}
        onBlur={onBlur}
        aria-labelledby={`${id}-legend`}
        aria-describedby={aria["aria-describedby"]}
        aria-invalid={aria["aria-invalid"]}
        className={cn(
          "stepper-input h-10 w-16 rounded-md border border-input bg-card px-2 text-center text-sm tabular-nums",
          "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring aria-[invalid=true]:border-destructive",
        )}
      />
      <button type="button" className={btn} aria-label={`One more: ${label}`} disabled={n != null && n >= max}
        onClick={() => onChange(Math.min(max, (n ?? 0) + 1))}>
        <Plus className="size-4" aria-hidden />
      </button>
    </div>
  );
});
