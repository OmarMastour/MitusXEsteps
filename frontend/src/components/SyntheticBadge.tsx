import { FlaskConical, FileInput } from "lucide-react";
import { cn } from "@/lib/utils";

/** Says where a patient's data comes from: a synthetic persona, or the exercise's given input files. */
export function SyntheticBadge({ synthetic, label, className }: { synthetic: boolean; label: string | null; className?: string }) {
  if (!label) return null;
  const Icon = synthetic ? FlaskConical : FileInput;
  return (
    <span className={cn(
      "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium [&_svg]:size-3.5",
      synthetic ? "border-dashed border-primary/50 bg-primary/5 text-primary" : "border-border bg-muted text-muted-foreground",
      className,
    )}>
      <Icon aria-hidden />{label}
    </span>
  );
}
