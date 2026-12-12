import * as React from "react";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

/** Label + control + hint + error, wired with aria-describedby. */
export function Field({ id, label, hint, error, className, children, as = "div" }: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  className?: string;
  children: React.ReactElement;
  as?: "div" | "fieldset";
}) {
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ") || undefined;
  const control = React.cloneElement(children, {
    id: as === "div" ? id : undefined,
    "aria-labelledby": as === "fieldset" ? `${id}-legend` : undefined,
    "aria-describedby": describedBy,
    "aria-invalid": error ? true : undefined,
  } as Record<string, unknown>);

  const body = (
    <>
      {hint && <p id={`${id}-hint`} className="text-xs text-muted-foreground">{hint}</p>}
      {control}
      {error && <p id={`${id}-error`} role="alert" className="text-xs font-medium text-destructive">{error}</p>}
    </>
  );

  if (as === "fieldset") {
    return (
      <fieldset className={cn("flex min-w-0 flex-col gap-2", className)}>
        <legend id={`${id}-legend`} className="mb-2 text-sm font-medium">{label}</legend>
        {body}
      </fieldset>
    );
  }
  return (
    <div className={cn("flex min-w-0 flex-col gap-2", className)}>
      <Label htmlFor={id}>{label}</Label>
      {body}
    </div>
  );
}

export function SectionCard({ n, title, description, children }: {
  n: number; title: string; description?: string; children: React.ReactNode;
}) {
  return (
    <section aria-labelledby={`section-${n}`} className="rounded-lg border bg-card shadow-[0_1px_2px_rgba(20,33,43,0.05)]">
      <header className="flex items-start gap-3 border-b px-6 py-4">
        <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary" aria-hidden>
          {n}
        </span>
        <div>
          <h2 id={`section-${n}`} className="text-base font-semibold">{n}. {title}</h2>
          {description && <p className="text-sm text-muted-foreground">{description}</p>}
        </div>
      </header>
      <div className="grid gap-x-6 gap-y-5 p-6 sm:grid-cols-2 lg:grid-cols-6">{children}</div>
    </section>
  );
}
