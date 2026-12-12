import { AlertOctagon, AlertTriangle, CheckCircle2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";

/** Friction marker: icon + word, never colour alone. */
export function Friction({ level }: { level: "none" | "minor" | "major" }) {
  if (level === "major") return <Badge variant="strong"><AlertOctagon aria-hidden />Major friction</Badge>;
  if (level === "minor") return <Badge variant="review"><AlertTriangle aria-hidden />Minor friction</Badge>;
  return <Badge variant="default"><CheckCircle2 aria-hidden />No friction</Badge>;
}
