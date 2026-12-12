import * as React from "react";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

/** Label + control + hint + error, wired with aria-describedby. */
export function Field({ id, label, hint, error, className, children, as = "div", extra }: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  className?: string;
  children: React.ReactElement;
  as?: "div" | "fieldset";
  extra?: React.ReactNode; // e.g. a "Read aloud" button, shown next to the label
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
      {hint && <p id={`${id}-hint`} className="field-hint text-xs text-muted-foreground">{hint}</p>}
      {control}
      {error && (
        <p id={`${id}-error`} role="alert" className="field-error flex items-start gap-1.5 text-xs font-medium text-destructive">
          <span aria-hidden className="font-bold">!</span>{error}
        </p>
      )}
    </>
  );

  if (as === "fieldset") {
    return (
      <fieldset className={cn("flex min-w-0 flex-col gap-2", className)}>
        <div className="mb-2 flex items-start justify-between gap-3">
          <legend id={`${id}-legend`} className="field-label text-sm font-medium">{label}</legend>
          {extra}
        </div>
        {body}
      </fieldset>
    );
  }
  return (
    <div className={cn("flex min-w-0 flex-col gap-2", className)}>
      <div className="flex items-start justify-between gap-3">
        <Label htmlFor={id} className="field-label">{label}</Label>
        {extra}
      </div>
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
