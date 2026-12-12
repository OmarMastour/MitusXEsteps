import { Check, Gauge, Minus } from "lucide-react";
import type { Margin } from "@/types";
import { Badge } from "@/components/ui/badge";

export function NearBadge() {
  return (
    <Badge variant="outline" className="border-primary/40 text-primary" data-near>
      <Gauge aria-hidden />Near threshold
    </Badge>
  );
}

/** Each criterion with its threshold and margin. "Near" = within THRESHOLDS["near"] (backend/rules.py).
 *  Display only: these lines never change whether a rule fires. */
export function Margins({ margins }: { margins: Margin[] }) {
  if (margins.length === 0) return null;
  return (
    <ul className="flex flex-col gap-1.5 text-sm" aria-label="Distance from each threshold">
      {margins.map((m) => (
        <li key={m.key} className="flex flex-wrap items-center gap-x-2 gap-y-1">
          {m.met
            ? <Check className="size-4 shrink-0 text-foreground" aria-label="Criterion met" />
            : <Minus className="size-4 shrink-0 text-muted-foreground" aria-label="Criterion not met" />}
          <span className={m.met ? "font-medium" : "text-muted-foreground"}>{m.text}</span>
          {m.near && <NearBadge />}
        </li>
      ))}
    </ul>
  );
}
