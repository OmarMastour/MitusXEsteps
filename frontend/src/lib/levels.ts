import { AlertOctagon, AlertTriangle, CircleHelp } from "lucide-react";

/** One look per flag level, shared by flag cards and the roster: always icon + word, never colour alone. */
export const LEVEL = {
  strong: { label: "Strong", icon: AlertOctagon, badge: "strong", bar: "border-l-strong" },
  review: { label: "Review", icon: AlertTriangle, badge: "review", bar: "border-l-review" },
  insufficient_data: { label: "Not enough data", icon: CircleHelp, badge: "muted", bar: "border-l-input" },
} as const;
