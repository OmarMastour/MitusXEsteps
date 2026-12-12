import { useEffect, useState } from "react";
import { Controller, useForm, useWatch, type Path } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link, useSearchParams } from "react-router-dom";
import { CheckCircle2, Lock, Save } from "lucide-react";
import { api } from "@/api";
import type { IntakeForm as IntakeFormT } from "@/types";
import { derive, intakeSchema, type IntakeValues } from "@/lib/schema";
import { fmtDateTime, fmtNum, fmtPct, todayIso } from "@/lib/utils";
import { Field, SectionCard } from "@/components/Field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { RadioGroup, RadioPill } from "@/components/ui/radio-group";
import { Button } from "@/components/ui/button";

const asNum = (v: unknown) => (v === "" || v == null ? null : Number(v));
const asText = (v: unknown) => (v === "" || v == null ? null : String(v));

export default function IntakeForm() {
  const [params] = useSearchParams();
  const pid = params.get("patient") ?? "ZFC-0417";
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const {
    register, control, handleSubmit, reset, getFieldState,
    formState: { errors, isSubmitting, isDirty, isLoading },
  } = useForm<IntakeValues>({
    resolver: zodResolver(intakeSchema),
    mode: "onBlur",
    defaultValues: async () => {
      try {
        const rec = await api.getForm(pid);
        setSaved(rec.updated_at);
        return rec.form as IntakeValues;
      } catch (e) {
        setLoadError((e as Error).message);
        return undefined as unknown as IntakeValues;
      }
    },
  });

  const w = useWatch({ control });
  const d = derive({
    dob: w.patient?.date_of_birth, visit: w.patient?.visit_date,
    height: w.body?.height_cm, weight: w.body?.weight_kg, before: w.body?.weight_6m_ago_kg,
  });

  useEffect(() => { if (isDirty) setSaved(null); }, [isDirty]);

  const err = (name: Path<IntakeValues>) => getFieldState(name).error?.message;
  const num = (name: Path<IntakeValues>) => register(name, { setValueAs: asNum });
  const txt = (name: Path<IntakeValues>) => register(name, { setValueAs: asText });

  const onSubmit = async (values: IntakeValues) => {
    setSaveError(null);
    const form = structuredClone(values) as IntakeFormT;
    if (form.eating.chewing_problems !== true) form.eating.chewing_details = null;
    if (form.activity.fall_last_6m !== true) form.activity.fall_count = null;
    try {
      const rec = await api.saveForm(pid, form);
      reset(rec.form as IntakeValues);
      setSaved(rec.updated_at);
    } catch (e) {
      setSaveError((e as Error).message);
    }
  };

  if (loadError) {
    return <p role="alert" className="rounded-lg border border-destructive/40 bg-card p-6 text-destructive">Could not load the form: {loadError}. Is the API running on :8000?</p>;
  }
  if (isLoading) return <p className="p-6 text-muted-foreground" aria-live="polite">Loading form…</p>;

  const yesNo = (name: Path<IntakeValues>, label: string, className = "lg:col-span-3") => (
    <Field id={name} label={label} error={err(name)} as="fieldset" className={className}>
      <Controller
        name={name}
        control={control}
        render={({ field }) => (
          <RadioGroup
            value={field.value == null ? "" : field.value ? "yes" : "no"}
            onValueChange={(v) => field.onChange(v === "yes")}
          >
            <RadioPill value="yes" label="Yes" />
            <RadioPill value="no" label="No" />
          </RadioGroup>
        )}
      />
    </Field>
  );

  const choice = <T extends string>(name: Path<IntakeValues>, label: string, options: [T, string][], className: string) => (
    <Field id={name} label={label} error={err(name)} as="fieldset" className={className}>
      <Controller
        name={name}
        control={control}
        render={({ field }) => (
          <RadioGroup value={(field.value as string | null) ?? ""} onValueChange={field.onChange}>
            {options.map(([v, l]) => <RadioPill key={v} value={v} label={l} />)}
          </RadioGroup>
        )}
      />
    </Field>
  );

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-6">
      <div>
        <p className="text-sm font-medium text-primary">Zero Family Clinic · Nutrition Service</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">Outpatient assessment form</h1>
        <p className="mt-2 max-w-2xl text-muted-foreground">
          Please answer what you can. Fields marked * are needed to identify you; everything else may be left blank.
        </p>
      </div>

      <SectionCard n={1} title="Patient">
        <Field id="patient.full_name" label="Full name *" error={err("patient.full_name")} className="lg:col-span-4">
          <Input autoComplete="name" {...txt("patient.full_name")} />
        </Field>
        <Field id="patient.patient_file" label="Patient file *" error={err("patient.patient_file")} className="lg:col-span-2">
          <Input {...txt("patient.patient_file")} />
        </Field>
        <Field id="patient.date_of_birth" label="Date of birth *" error={err("patient.date_of_birth")} className="lg:col-span-2">
          <Input type="date" max={todayIso()} {...txt("patient.date_of_birth")} />
        </Field>
        <Field id="computed.age" label="Age at visit (calculated)" className="lg:col-span-1">
          <Input readOnly tabIndex={-1} value={d.age == null ? "—" : `${d.age} y`} />
        </Field>
        <Field id="patient.visit_date" label="Date of visit *" error={err("patient.visit_date")} className="lg:col-span-3">
          <Input type="date" max={todayIso()} {...txt("patient.visit_date")} />
        </Field>
        <Field id="patient.lives_with" label="Lives with" error={err("patient.lives_with")} className="sm:col-span-2 lg:col-span-6">
          <Input placeholder="e.g. alone, partner, family" {...txt("patient.lives_with")} />
        </Field>
      </SectionCard>

      <SectionCard n={2} title="Body">
        <Field id="body.height_cm" label="Height (cm)" error={err("body.height_cm")} className="lg:col-span-2">
          <Input type="number" inputMode="decimal" step="0.1" min={100} max={230} {...num("body.height_cm")} />
        </Field>
        <Field id="body.weight_kg" label="Weight today (kg)" error={err("body.weight_kg")} className="lg:col-span-2">
          <Input type="number" inputMode="decimal" step="0.1" min={25} max={300} {...num("body.weight_kg")} />
        </Field>
        <Field id="body.weight_6m_ago_kg" label="Weight 6 months ago (kg)" error={err("body.weight_6m_ago_kg")} className="lg:col-span-2">
          <Input type="number" inputMode="decimal" step="0.1" min={25} max={300} {...num("body.weight_6m_ago_kg")} />
        </Field>
        <Field id="computed.bmi" label="BMI, kg/m² (calculated)" className="lg:col-span-2">
          <Input readOnly tabIndex={-1} value={fmtNum(d.bmi, 1)} />
        </Field>
        <Field id="computed.change" label="Weight change, 6 months (calculated)" className="lg:col-span-2">
          <Input readOnly tabIndex={-1} value={fmtPct(d.change)} />
        </Field>
        {yesNo("body.unplanned_weight_loss", "Weight loss you did not plan?", "lg:col-span-2")}
      </SectionCard>

      <SectionCard n={3} title="Eating">
        <Field id="eating.meals_per_day" label="Meals per day" error={err("eating.meals_per_day")} className="lg:col-span-2">
          <Input type="number" inputMode="numeric" min={0} max={10} {...num("eating.meals_per_day")} />
        </Field>
        {choice("eating.appetite", "Appetite", [["normal", "Normal"], ["less", "Less than before"]], "lg:col-span-4")}
        <fieldset className="sm:col-span-2 lg:col-span-6">
          <legend className="mb-1 text-sm font-medium">Protein foods per week</legend>
          <p className="mb-3 text-xs text-muted-foreground">Number of times per week you eat each one.</p>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {(["eggs", "meat", "fish", "legumes"] as const).map((k) => (
              <Field key={k} id={`eating.protein_per_week.${k}`} label={k === "legumes" ? "Lentils / beans" : k[0].toUpperCase() + k.slice(1)} error={err(`eating.protein_per_week.${k}`)}>
                <Input type="number" inputMode="numeric" min={0} max={70} {...num(`eating.protein_per_week.${k}`)} />
              </Field>
            ))}
          </div>
        </fieldset>
        <Field id="eating.dairy_per_day" label="Dairy per day (portions)" error={err("eating.dairy_per_day")} className="lg:col-span-2">
          <Input type="number" inputMode="decimal" step="0.5" min={0} max={20} {...num("eating.dairy_per_day")} />
        </Field>
        <Field id="eating.dairy_details" label="Which dairy?" error={err("eating.dairy_details")} className="lg:col-span-2">
          <Input placeholder="e.g. yogurt, milk, cheese" {...txt("eating.dairy_details")} />
        </Field>
        <Field id="eating.water_glasses_per_day" label="Water per day (glasses)" error={err("eating.water_glasses_per_day")} className="lg:col-span-2">
          <Input type="number" inputMode="numeric" min={0} max={40} {...num("eating.water_glasses_per_day")} />
        </Field>
        {yesNo("eating.chewing_problems", "Problems chewing?", "lg:col-span-2")}
        {w.eating?.chewing_problems === true && (
          <Field id="eating.chewing_details" label="What is the problem?" error={err("eating.chewing_details")} className="lg:col-span-4">
            <Input {...txt("eating.chewing_details")} />
          </Field>
        )}
        <Field id="eating.supplements" label="Supplements" error={err("eating.supplements")} className="sm:col-span-2 lg:col-span-6">
          <Input placeholder="Write “none” if you take none" {...txt("eating.supplements")} />
        </Field>
      </SectionCard>

      <SectionCard n={4} title="Activity and health">
        <Field id="activity.walking" label="Walking" error={err("activity.walking")} className="sm:col-span-2 lg:col-span-6">
          <Textarea rows={2} placeholder="How much do you walk? Any change?" {...txt("activity.walking")} />
        </Field>
        {yesNo("activity.fall_last_6m", "Fall in the last 6 months?", "lg:col-span-2")}
        {w.activity?.fall_last_6m === true && (
          <Field id="activity.fall_count" label="How many falls?" error={err("activity.fall_count")} className="lg:col-span-2">
            <Input type="number" inputMode="numeric" min={1} max={50} {...num("activity.fall_count")} />
          </Field>
        )}
        {yesNo("activity.uses_smart_insole", "Uses a smart insole?", "lg:col-span-2")}
        <Field id="activity.medicines" label="Medicines" error={err("activity.medicines")} className="sm:col-span-2 lg:col-span-6">
          <Textarea rows={2} {...txt("activity.medicines")} />
        </Field>
        {choice("activity.daylight", "Time outside in daylight",
          [["daily", "Daily"], ["sometimes", "Sometimes"], ["rarely", "Rarely"]], "sm:col-span-2 lg:col-span-6")}
      </SectionCard>

      <section aria-labelledby="section-5" className="flex items-start gap-3 rounded-lg border border-dashed bg-muted/60 px-6 py-5">
        <Lock className="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-hidden />
        <div>
          <h2 id="section-5" className="text-base font-semibold">5. For the dietitian</h2>
          <p className="text-sm text-muted-foreground">Completed by the clinic team during your visit. Nothing to fill in here.</p>
        </div>
      </section>

      <div data-savebar className="sticky bottom-0 -mx-4 flex flex-wrap items-center justify-between gap-3 border-t bg-background/95 px-4 py-4 backdrop-blur sm:mx-0 sm:rounded-lg sm:border sm:px-6">
        <div aria-live="polite" className="text-sm">
          {saveError ? (
            <span role="alert" className="font-medium text-destructive">Not saved: {saveError}</span>
          ) : Object.keys(errors).length > 0 ? (
            <span className="font-medium text-destructive">Please check the highlighted fields.</span>
          ) : saved && !isDirty ? (
            <span className="inline-flex items-center gap-1.5 text-muted-foreground">
              <CheckCircle2 className="size-4 text-primary" aria-hidden /> Saved {fmtDateTime(saved)} ·{" "}
              <Link className="font-medium text-primary underline-offset-4 hover:underline" to={`/clinician/${pid}`}>Open clinician view</Link>
            </span>
          ) : (
            <span className="text-muted-foreground">Unsaved changes</span>
          )}
        </div>
        <Button type="submit" size="lg" disabled={isSubmitting}>
          <Save aria-hidden /> {isSubmitting ? "Saving…" : "Save form"}
        </Button>
      </div>
    </form>
  );
}
