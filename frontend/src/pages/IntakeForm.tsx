import { useCallback, useEffect, useRef, useState } from "react";
import { useForm, useWatch, type Path } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, CheckCircle2, FlaskConical, History, Lock, Pencil, Save, Send } from "lucide-react";
import { api } from "@/api";
import type { IntakeForm as IntakeFormT } from "@/types";
import { derive, intakeSchema, type IntakeValues } from "@/lib/schema";
import { SCREENS, SECTIONS, fieldNames, type Question } from "@/lib/intakeQuestions";
import { cn, fmtDateTime } from "@/lib/utils";
import { SectionCard } from "@/components/Field";
import { QuestionField, formatAnswer } from "@/components/intake/QuestionField";
import { Button } from "@/components/ui/button";

type Mode = "comfortable" | "classic";
const MODE_KEY = "mitus.intakeMode";
const draftKey = (pid: string) => `mitus.intakeDraft.${pid}`;

interface Draft { values: unknown; step: number; savedAt: string }

function readDraft(pid: string): Draft | null {
  try { return JSON.parse(localStorage.getItem(draftKey(pid)) ?? "null"); } catch { return null; }
}

const get = (obj: unknown, path: string): unknown =>
  path.split(".").reduce<unknown>((o, k) => (o == null ? o : (o as Record<string, unknown>)[k]), obj);

export default function IntakeForm() {
  const [params, setParams] = useSearchParams();
  const pid = params.get("patient") ?? "ZFC-0417";
  const simulation = params.get("simulation");
  const [mode, setModeState] = useState<Mode>(
    () => (params.get("mode") as Mode | null) ?? (localStorage.getItem(MODE_KEY) as Mode | null) ?? "comfortable",
  );
  const comfortable = mode === "comfortable";
  const [step, setStep] = useState(0);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [restored, setRestored] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  // ?fresh=1 (scripts, "Try it as Hédi"): forget any draft kept on this device. The draft is
  // removed during the first render (before the form loads it); the URL is cleaned in an effect.
  const freshDone = useRef(false);
  if (!freshDone.current && params.get("fresh") === "1") {
    freshDone.current = true;
    localStorage.removeItem(draftKey(pid));
  }
  useEffect(() => {
    if (params.get("fresh") === "1") {
      const next = new URLSearchParams(params);
      next.delete("fresh");
      setParams(next, { replace: true });
    }
  }, [params, setParams]);

  const setMode = (m: Mode) => {
    setModeState(m);
    localStorage.setItem(MODE_KEY, m);
  };

  const {
    register, control, handleSubmit, reset, trigger, getFieldState, getValues, watch,
    formState: { errors, isSubmitting, isDirty, isLoading },
  } = useForm<IntakeValues>({
    resolver: zodResolver(intakeSchema),
    mode: "onBlur",
    defaultValues: async () => {
      try {
        const rec = await api.getForm(pid);
        setSaved(rec.updated_at);
        const draft = readDraft(pid);
        if (draft && (!rec.updated_at || draft.savedAt > rec.updated_at)) {
          setRestored(draft.savedAt);
          setStep(Math.min(draft.step ?? 0, SCREENS.length));
          return draft.values as IntakeValues;
        }
        return rec.form as IntakeValues;
      } catch (e) {
        setLoadError((e as Error).message);
        return undefined as unknown as IntakeValues;
      }
    },
  });

  // Save progress on this device as the patient goes, so they can stop and come back.
  const stepRef = useRef(step);
  stepRef.current = step;
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    const sub = watch((values) => {
      clearTimeout(t);
      t = setTimeout(() => localStorage.setItem(draftKey(pid),
        JSON.stringify({ values, step: stepRef.current, savedAt: new Date().toISOString() } satisfies Draft)), 300);
    });
    return () => { clearTimeout(t); sub.unsubscribe(); };
  }, [watch, pid]);

  const w = useWatch({ control });
  const derived = derive({
    dob: w.patient?.date_of_birth, visit: w.patient?.visit_date,
    height: w.body?.height_cm, weight: w.body?.weight_kg, before: w.body?.weight_6m_ago_kg,
  });

  const err = (name: string) => getFieldState(name as Path<IntakeValues>).error?.message;
  const visible = (q: Question) => !q.showIf || q.showIf(w as Partial<IntakeValues>);

  const discardDraft = () => {
    localStorage.removeItem(draftKey(pid));
    setRestored(null);
    void api.getForm(pid).then((rec) => { reset(rec.form as IntakeValues); setStep(0); });
  };

  const goTo = useCallback((n: number) => {
    setStep(n);
    window.scrollTo({ top: 0 });
    requestAnimationFrame(() => headingRef.current?.focus());
  }, []);

  const next = async () => {
    const ok = await trigger(fieldNames(SCREENS[step]).filter((n) => {
      const q = SCREENS[step].questions.find((x) => x.name === n)!;
      return visible(q);
    }), { shouldFocus: true });
    if (ok) goTo(step + 1);
  };

  const onSubmit = async (values: IntakeValues) => {
    setSaveError(null);
    const form = structuredClone(values) as IntakeFormT;
    if (form.eating.chewing_problems !== true) form.eating.chewing_details = null;
    if (form.activity.fall_last_6m !== true) form.activity.fall_count = null;
    if (simulation) {            // simulation: nothing is sent
      setSent(true);
      return;
    }
    try {
      const rec = await api.saveForm(pid, form);
      localStorage.removeItem(draftKey(pid));
      setRestored(null);
      reset(rec.form as IntakeValues);
      setSaved(rec.updated_at);
      setSent(true);
    } catch (e) {
      setSaveError((e as Error).message);
    }
  };

  if (loadError) {
    return <p role="alert" className="rounded-xl border border-destructive/40 bg-card p-6 text-destructive">We could not load the form ({loadError}). Is the API running on :8000?</p>;
  }
  if (isLoading) return <FormSkeleton />;

  const banner = simulation && (
    <div role="note" className="flex flex-wrap items-center gap-3 rounded-xl border border-review/40 bg-review-bg px-5 py-3 text-review-fg">
      <FlaskConical className="size-5 shrink-0" aria-hidden />
      <p className="flex-1 font-medium">Simulation: you are trying the form as Hédi. Nothing you enter is sent to the clinic.</p>
      <Link to="/simulation/hedi" className="font-semibold underline underline-offset-4">Back to the simulation</Link>
    </div>
  );

  // Same width and the same place for the layout switch in both modes, so it never jumps when clicked.
  const header = (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm font-medium text-primary">Mitus AI×eSteps Health · Nutrition Service</p>
        <div role="group" aria-label="Layout" className="grid grid-cols-2 gap-1 rounded-full border bg-card p-1">
          {([["comfortable", "Step by step, larger text"], ["classic", "All on one page"]] as const).map(([m, l]) => (
            <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)}
              className={cn("min-h-11 whitespace-nowrap rounded-full px-4 text-sm font-medium transition-colors",
                mode === m ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground")}>
              {l}
            </button>
          ))}
        </div>
      </div>
      <h1 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">Outpatient assessment form</h1>
      <p className="max-w-2xl text-muted-foreground">
        {comfortable
          ? "One small step at a time. Your answers are kept on this device as you go, so you can stop and come back later."
          : "Fields marked * are needed to identify you; everything else may be left blank."}
      </p>
    </div>
  );

  const restoredNote = restored && (
    <div role="status" className="flex flex-wrap items-center gap-3 rounded-xl border bg-card px-5 py-3">
      <History className="size-5 text-primary" aria-hidden />
      <p className="flex-1">Draft restored: your answers from {fmtDateTime(restored)} were kept on this device.</p>
      <Button type="button" variant="outline" onClick={discardDraft}>Start again</Button>
    </div>
  );

  if (sent) {
    return (
      <div className="mx-auto flex max-w-xl flex-col items-center gap-4 rounded-2xl border bg-card p-10 text-center shadow-soft">
        {banner}
        <CheckCircle2 className="size-14 text-primary" aria-hidden />
        <h1 className="font-display text-3xl font-semibold">Thank you</h1>
        <p className="text-lg text-muted-foreground">
          {simulation ? "In a real visit, your answers would now be sent to the clinic. In this simulation nothing was sent."
            : "Your answers were sent to the clinic. The dietitian will go through them with you."}
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <Button type="button" variant="outline" onClick={() => { setSent(false); goTo(0); }}>Look at my answers again</Button>
          {simulation ? <Button asChild><Link to="/simulation/hedi">Back to the simulation</Link></Button>
            : <Button asChild variant="outline"><Link to={`/clinician/${pid}`}>Open clinician view</Link></Button>}
        </div>
      </div>
    );
  }

  // ---------------- classic: everything on one page ----------------
  if (!comfortable) {
    return (
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="mx-auto flex w-full max-w-4xl flex-col gap-6">
        {banner}{header}{restoredNote}
        {SECTIONS.map((s) => (
          <SectionCard key={s.id} n={s.n} title={s.title}>
            {s.questions.filter(visible).map((q) => (
              <QuestionField key={q.name} q={q} control={control} register={register} error={err(q.name)}
                derived={derived} comfortable={false} className={q.span} />
            ))}
          </SectionCard>
        ))}
        <Section5Note />
        <div data-savebar className="sticky bottom-0 -mx-4 flex flex-wrap items-center justify-between gap-3 border-t bg-background/95 px-4 py-4 backdrop-blur sm:mx-0 sm:rounded-xl sm:border sm:px-6">
          <div aria-live="polite" className="text-sm">
            {saveError ? <span role="alert" className="font-medium text-destructive">Not saved: {saveError}</span>
              : Object.keys(errors).length > 0 ? <span className="font-medium text-destructive">Some answers need checking: see the messages in red.</span>
              : saved && !isDirty ? <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                  <CheckCircle2 className="size-4 text-primary" aria-hidden /> Saved {fmtDateTime(saved)} ·{" "}
                  <Link className="font-medium text-primary underline-offset-4 hover:underline" to={`/clinician/${pid}`}>Open clinician view</Link>
                </span>
              : <span className="text-muted-foreground">Unsaved changes (kept on this device)</span>}
          </div>
          <Button type="submit" size="lg" disabled={isSubmitting}><Save aria-hidden /> {isSubmitting ? "Saving…" : "Save form"}</Button>
        </div>
      </form>
    );
  }

  // ---------------- comfortable: one section per screen ----------------
  const total = SCREENS.length + 1; // + "check and send"
  const section = SCREENS[step];
  const reviewing = step === SCREENS.length;
  const title = reviewing ? "Check and send" : section.title;

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="comfortable mx-auto flex w-full max-w-4xl flex-col gap-6">
      {banner}{header}{restoredNote}

      <div data-step-total={total} className="flex flex-col gap-2">
        <p className="text-base font-medium">Step {step + 1} of {total} · {title}</p>
        <div role="progressbar" aria-label="Form progress" aria-valuemin={1} aria-valuemax={total} aria-valuenow={step + 1}
          aria-valuetext={`Step ${step + 1} of ${total}: ${title}`} className="flex gap-1.5">
          {Array.from({ length: total }, (_, i) => (
            <span key={i} className={cn("h-2.5 flex-1 rounded-full transition-colors", i <= step ? "bg-primary" : "bg-muted")} />
          ))}
        </div>
      </div>

      <section aria-labelledby="step-title" className="rounded-2xl border bg-card p-6 shadow-soft sm:p-8">
        <h2 id="step-title" ref={headingRef} tabIndex={-1} className="font-display text-2xl font-semibold sm:text-3xl">{title}</h2>
        {reviewing ? (
          <Review values={getValues()} onEdit={goTo} />
        ) : (
          <>
            <p className="mt-1 text-muted-foreground">{section.intro}</p>
            <div className="mt-6 flex flex-col gap-7">
              {section.questions.filter(visible).map((q) => (
                <QuestionField key={q.name} q={q} control={control} register={register} error={err(q.name)}
                  derived={derived} comfortable />
              ))}
            </div>
          </>
        )}
      </section>

      {saveError && <p role="alert" className="font-medium text-destructive">Not sent: {saveError}</p>}

      <div data-stepbar className="sticky bottom-0 -mx-4 flex items-center justify-between gap-3 border-t bg-background/95 px-4 py-4 backdrop-blur sm:mx-0 sm:rounded-2xl sm:border sm:px-6">
        <Button type="button" variant="outline" size="lg" onClick={() => goTo(step - 1)} disabled={step === 0}>
          <ArrowLeft aria-hidden /> Back
        </Button>
        <p className="hidden text-sm text-muted-foreground sm:block" aria-live="polite">Your answers are kept on this device</p>
        {reviewing ? (
          <Button type="submit" size="lg" disabled={isSubmitting}><Send aria-hidden /> {isSubmitting ? "Sending…" : "Send to the clinic"}</Button>
        ) : (
          <Button type="button" size="lg" onClick={() => void next()}>Next <ArrowRight aria-hidden /></Button>
        )}
      </div>
    </form>
  );
}

function Review({ values, onEdit }: { values: IntakeValues; onEdit: (step: number) => void }) {
  return (
    <div className="mt-4 flex flex-col gap-6">
      <p className="text-muted-foreground">Please check your answers. You can change any of them before sending.</p>
      {SECTIONS.map((s, i) => (
        <div key={s.id} className="rounded-xl border p-5">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h3 className="text-lg font-semibold">{s.plainTitle}</h3>
            <Button type="button" variant="outline" onClick={() => onEdit(SCREENS.findIndex((x) => x.sectionIndex === i))}
              aria-label={`Change: ${s.plainTitle}`}>
              <Pencil aria-hidden /> Change
            </Button>
          </div>
          <dl className="grid gap-x-4 gap-y-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
            {s.questions.filter((q) => q.kind !== "computed" && (!q.showIf || q.showIf(values))).map((q) => {
              const v = formatAnswer(q, get(values, q.name));
              return (
                <div key={q.name} className="contents">
                  <dt className="text-muted-foreground">{q.plain ?? q.label}</dt>
                  <dd className={v === "Not answered" ? "italic text-muted-foreground" : "font-medium"}>{v}</dd>
                </div>
              );
            })}
          </dl>
        </div>
      ))}
      <Section5Note />
    </div>
  );
}

function Section5Note() {
  return (
    <section aria-label="Section 5" className="flex items-start gap-3 rounded-xl border border-dashed bg-muted/60 px-6 py-5">
      <Lock className="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-hidden />
      <div>
        <h2 className="text-base font-semibold">5. For the dietitian</h2>
        <p className="text-sm text-muted-foreground">Completed by the clinic team during your visit. Nothing to fill in here.</p>
      </div>
    </section>
  );
}

function FormSkeleton() {
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6" aria-busy="true" aria-label="Loading the form">
      <div className="skeleton h-10 w-2/3" />
      <div className="skeleton h-4 w-1/2" />
      {[0, 1].map((i) => <div key={i} className="skeleton h-64 w-full rounded-2xl" />)}
    </div>
  );
}
