import { useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";

export function CollapsibleCard({ title, summary, icon, badge, children, onOpenChange, className }: {
  title: string; summary?: ReactNode; icon?: ReactNode; badge?: ReactNode; children: ReactNode;
  onOpenChange?: (open: boolean) => void; className?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Collapsible
      open={open}
      onOpenChange={(o) => { setOpen(o); onOpenChange?.(o); }}
      className={cn("rounded-xl border bg-card shadow-soft", className)}
    >
      <h2>
        <CollapsibleTrigger className="flex w-full items-start gap-3 rounded-xl p-5 text-left hover:bg-muted/50 sm:p-6">
          {icon && <span className="mt-0.5 text-muted-foreground" aria-hidden>{icon}</span>}
          <span className="min-w-0 flex-1">
            <span className="flex flex-wrap items-center gap-2 text-base font-semibold">{title}{badge}</span>
            {summary && <span className="mt-1 block text-sm font-normal text-muted-foreground">{summary}</span>}
          </span>
          <ChevronDown className={cn("mt-1 size-5 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} aria-hidden />
        </CollapsibleTrigger>
      </h2>
      <CollapsibleContent className="collapsible-content border-t">
        <div className="px-5 py-5 sm:px-6">{children}</div>
      </CollapsibleContent>
    </Collapsible>
  );
}
