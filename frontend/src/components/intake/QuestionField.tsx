import { Controller, type Control, type Path, type UseFormRegister } from "react-hook-form";
import type { Question } from "@/lib/intakeQuestions";
import type { IntakeValues } from "@/lib/schema";
import { fmtNum, fmtPct } from "@/lib/utils";
import { Field } from "@/components/Field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { RadioGroup, RadioPill } from "@/components/ui/radio-group";
import { DateParts } from "./DateParts";
import { Stepper } from "./Stepper";
import { ReadAloud } from "./ReadAloud";

const asNum = (v: unknown) => (v === "" || v == null ? null : Number(v));
const asText = (v: unknown) => (v === "" || v == null ? null : String(v));

export interface Derived { age: number | null; bmi: number | null; change: number | null }

/** One question, rendered the same way in both layouts; `comfortable` only changes wording and size. */
export function QuestionField({ q, control, register, error, derived, comfortable, className }: {
  q: Question;
  control: Control<IntakeValues>;
  register: UseFormRegister<IntakeValues>;
  error?: string;
  derived: Derived;
  comfortable: boolean;
  className?: string;
}) {
  const id = q.name;
  const label = (comfortable && q.plain ? q.plain : q.label) + (q.required ? " *" : "");
  const speak = comfortable ? <ReadAloud label={label.replace(" *", "")} text={[label.replace(" *", ""), q.help].filter(Boolean).join(". ")} /> : undefined;
  const common = { id, label, hint: q.help, error, className, extra: speak };
  const name = q.name as Path<IntakeValues>;

  switch (q.kind) {
    case "computed": {
      const v = q.name === "computed.age" ? (derived.age == null ? "—" : `${derived.age} y`)
        : q.name === "computed.bmi" ? fmtNum(derived.bmi, 1) : fmtPct(derived.change);
      return (
        <Field {...common} hint={comfortable ? "Worked out for you from your answers." : "Calculated automatically"} extra={undefined}>
          <Input readOnly tabIndex={-1} value={v} />
        </Field>
      );
    }
    case "text":
      return <Field {...common}><Input placeholder={q.placeholder} {...register(name, { setValueAs: asText })} /></Field>;
    case "textarea":
      return <Field {...common}><Textarea rows={2} {...register(name, { setValueAs: asText })} /></Field>;
    case "number":
      return (
        <Field {...common}>
          <Input type="number" inputMode="decimal" step={q.step} min={q.min} max={q.max} {...register(name, { setValueAs: asNum })} />
        </Field>
      );
    case "date":
      return (
        <Field {...common} as="fieldset">
          <Controller name={name} control={control} render={({ field }) => (
            <DateParts id={id} ref={field.ref} value={field.value as string | null} onChange={field.onChange} onBlur={field.onBlur} />
          )} />
        </Field>
      );
    case "stepper":
      return (
        <Field {...common} as="fieldset">
          <Controller name={name} control={control} render={({ field }) => (
            <Stepper id={id} ref={field.ref} label={q.label} icon={q.icon} min={q.min} max={q.max}
              value={field.value as number | null} onChange={field.onChange} onBlur={field.onBlur} />
          )} />
        </Field>
      );
    case "yesno":
      return (
        <Field {...common} as="fieldset">
          <Controller name={name} control={control} render={({ field }) => (
            <RadioGroup ref={field.ref} value={field.value == null ? "" : field.value ? "yes" : "no"}
              onValueChange={(v) => field.onChange(v === "yes")}>
              <RadioPill value="yes" label="Yes" />
              <RadioPill value="no" label="No" />
            </RadioGroup>
          )} />
        </Field>
      );
    case "choice":
      return (
        <Field {...common} as="fieldset">
          <Controller name={name} control={control} render={({ field }) => (
            <RadioGroup ref={field.ref} value={(field.value as string | null) ?? ""} onValueChange={field.onChange}>
              {q.options!.map(([v, l]) => <RadioPill key={v} value={v} label={l} />)}
            </RadioGroup>
          )} />
        </Field>
      );
  }
}

/** Human-readable answer for the "check and send" step. */
export function formatAnswer(q: Question, v: unknown): string {
  if (v === null || v === undefined || v === "") return "Not answered";
  if (q.kind === "yesno") return v ? "Yes" : "No";
  if (q.kind === "choice") return q.options?.find(([k]) => k === v)?.[1] ?? String(v);
  if (q.kind === "date") {
    const s = String(v);
    if (s.startsWith("!")) return "Date to check";
    const [y, m, d] = s.split("-");
    return `${d}/${m}/${y}`;
  }
  if (typeof v === "number") return `${v}${q.unit ? ` ${q.unit}` : ""}`;
  return String(v);
}
