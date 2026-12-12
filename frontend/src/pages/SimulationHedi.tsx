import { Link } from "react-router-dom";
import { motion } from "motion/react";
import { ArrowRight, FlaskConical, Info, Laptop, Quote, Wrench } from "lucide-react";
import sim from "@/data/simulation_hedi.json";
import { Avatar } from "@/components/Avatar";
import { CompareSlider } from "@/components/CompareSlider";
import { Friction } from "@/components/Friction";
import { Button } from "@/components/ui/button";

type Level = "none" | "minor" | "major";

function Disclaimer() {
  return (
    <p role="note" className="flex items-start gap-2 rounded-xl border border-review/40 bg-review-bg px-4 py-3 text-sm font-medium text-review-fg">
      <Info className="mt-0.5 size-4 shrink-0" aria-hidden />{sim.disclaimer}
    </p>
  );
}

function Evidence({ items }: { items: { label: string; value: string }[] }) {
  return (
    <dl className="grid gap-2 text-sm">
      {items.map((e) => (
        <div key={e.label} className="rounded-lg bg-muted/70 px-3 py-2">
          <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{e.label}</dt>
          <dd className="font-semibold tabular-nums">{e.value}</dd>
        </div>
      ))}
    </dl>
  );
}

// Animates on mount (staggered), not on scroll: content must never stay hidden
// when the page is printed, captured or read without scrolling.
const reveal = (i = 0) =>
  ({
    initial: { opacity: 0, y: 16 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.4, ease: "easeOut", delay: Math.min(i, 8) * 0.06 },
  }) as const;

export default function SimulationHedi() {
  const p = sim.persona;
  return (
    <div className="flex flex-col gap-10">
      <Disclaimer />

      {/* Persona header */}
      <section aria-labelledby="persona-title" className="hero-surface overflow-hidden rounded-2xl border p-6 shadow-soft sm:p-8">
        <div className="flex flex-col gap-6 md:flex-row md:items-start">
          <Avatar id={p.patient_id} name={p.name} size={112} tag />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-primary">Patient journey simulation</p>
            <h1 id="persona-title" className="font-display mt-1 text-3xl font-semibold tracking-tight sm:text-4xl">
              Filling in the form as {p.name.split(" ")[0]}
            </h1>
            <p className="mt-2 text-lg text-muted-foreground">{p.age} years old · lives with {p.lives_with}</p>
            <ul className="mt-4 flex flex-wrap gap-2">
              {p.facts.map((f) => <li key={f} className="rounded-full border bg-card px-3 py-1 text-sm">{f}</li>)}
            </ul>
          </div>
        </div>
        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {p.assumptions.map((a) => (
            <div key={a.label} className="rounded-xl border bg-card/80 p-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Assumption · {a.label}</p>
              <p className="mt-1 text-sm">{a.text}</p>
            </div>
          ))}
        </div>
        <p className="mt-4 text-sm text-muted-foreground">{sim.method}</p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Button asChild size="lg">
            <Link to="/intake?mode=comfortable&simulation=hedi&fresh=1"><FlaskConical aria-hidden />Try it as Hédi</Link>
          </Button>
          <Button asChild variant="outline" size="lg">
            <Link to={`/clinician/${p.patient_id}`}>Open his clinician view <ArrowRight aria-hidden /></Link>
          </Button>
        </div>
      </section>

      {/* Journey timeline */}
      <section aria-labelledby="journey-title" className="flex flex-col gap-6">
        <div>
          <h2 id="journey-title" className="font-display text-2xl font-semibold sm:text-3xl">His journey through the original form</h2>
          <p className="text-muted-foreground">Step by step, with what the script measured.</p>
        </div>
        <ol className="relative flex flex-col gap-6 border-l-2 border-border pl-6 sm:pl-8">
          {sim.steps.map((s, i) => (
            <motion.li key={s.id} {...reveal(i)} className="relative">
              <span className="absolute -left-[2.15rem] top-5 flex size-8 items-center justify-center rounded-full border-2 border-card bg-primary text-sm font-semibold text-primary-foreground sm:-left-[2.65rem]" aria-hidden>
                {i + 1}
              </span>
              <article className="grid gap-5 rounded-2xl border bg-card p-5 shadow-soft md:grid-cols-[14rem_minmax(0,1fr)] sm:p-6">
                <img src={s.screenshot} alt={`Screenshot: ${s.title}`} width={547} height={787} loading="lazy"
                  className="w-full rounded-lg border object-cover object-top md:h-80" />
                <div className="flex min-w-0 flex-col gap-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-lg font-semibold">Step {i + 1}: {s.title}</h3>
                    <Friction level={s.friction as Level} />
                  </div>
                  <p>{s.action}</p>
                  <blockquote className="flex gap-2 rounded-lg border-l-4 border-primary/50 bg-muted/60 px-4 py-3 italic">
                    <Quote className="mt-1 size-4 shrink-0 text-primary" aria-hidden />“{s.thought}”
                  </blockquote>
                  <Evidence items={s.evidence} />
                </div>
              </article>
            </motion.li>
          ))}
        </ol>
        <motion.article {...reveal(3)} className="grid gap-5 rounded-2xl border bg-card p-5 shadow-soft md:grid-cols-[18rem_minmax(0,1fr)] sm:p-6">
          <img src={sim.clinician.screenshot} alt="Screenshot: the clinician view on a laptop" loading="lazy" className="w-full rounded-lg border" />
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 text-lg font-semibold"><Laptop className="size-5" aria-hidden />{sim.clinician.title}</h3>
              <Friction level={sim.clinician.friction as Level} />
            </div>
            <blockquote className="rounded-lg border-l-4 border-primary/50 bg-muted/60 px-4 py-3 italic">“{sim.clinician.thought}”</blockquote>
            <Evidence items={sim.clinician.evidence} />
            <p className="text-sm text-muted-foreground">{sim.clinician.verdict}</p>
          </div>
        </motion.article>
      </section>

      {/* Three slow-downs */}
      <section aria-labelledby="slow-title" className="flex flex-col gap-6">
        <h2 id="slow-title" className="font-display text-2xl font-semibold sm:text-3xl">3 things that slow Hédi down</h2>
        <div className="grid gap-5 lg:grid-cols-3">
          {sim.slowdowns.map((s) => (
            <motion.article key={s.rank} {...reveal(s.rank + 3)} className="flex flex-col gap-4 rounded-2xl border bg-card p-6 shadow-soft">
              <div className="flex items-center gap-3">
                <span className="font-display flex size-11 items-center justify-center rounded-full bg-strong-bg text-xl font-semibold text-strong-fg" aria-label={`Rank ${s.rank}`}>
                  {s.rank}
                </span>
                <h3 className="text-lg font-semibold leading-snug">{s.title}</h3>
              </div>
              <p>{s.problem}</p>
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Why it matters at 71</h4>
                <p className="mt-1 text-sm">{s.why}</p>
              </div>
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Evidence (measured)</h4>
                <ul className="mt-1 list-disc space-y-0.5 pl-5 text-sm">{s.evidence.map((e) => <li key={e}>{e}</li>)}</ul>
              </div>
              <div className="mt-auto rounded-xl bg-primary/8 p-4">
                <h4 className="flex items-center gap-1.5 text-sm font-semibold text-primary"><Wrench className="size-4" aria-hidden />The fix</h4>
                <p className="mt-1 text-sm">{s.fix}</p>
                <ul className="mt-2 list-disc space-y-0.5 pl-5 text-sm font-medium">{s.after.map((e) => <li key={e}>{e}</li>)}</ul>
              </div>
            </motion.article>
          ))}
        </div>
      </section>

      {/* Before / after */}
      <section aria-labelledby="ba-title" className="flex flex-col gap-6">
        <div>
          <h2 id="ba-title" className="font-display text-2xl font-semibold sm:text-3xl">Before and after</h2>
          <p className="text-muted-foreground">Real screenshots from the walkthrough. Drag the slider, or use the buttons.</p>
        </div>
        <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-4">
          {[...sim.slowdowns.map((s) => ({ key: String(s.rank), title: `${s.rank}. ${s.title}`, before: s.before, after: s.after_image })),
            { key: "date", title: sim.extra_fix.title, before: sim.extra_fix.before, after: sim.extra_fix.after_image }].map((c) => (
            <figure key={c.key} className="flex flex-col gap-3 rounded-2xl border bg-card p-4 shadow-soft">
              <figcaption className="font-semibold">{c.title}</figcaption>
              <CompareSlider before={c.before} after={c.after} label={c.title} />
            </figure>
          ))}
        </div>
        <p className="rounded-xl border bg-card p-4 text-sm">{sim.extra_fix.text}</p>
      </section>

      <section aria-labelledby="try-title" className="hero-surface flex flex-col items-start gap-4 rounded-2xl border p-6 shadow-soft sm:p-8">
        <h2 id="try-title" className="font-display text-2xl font-semibold">Try it as Hédi</h2>
        <p className="max-w-2xl text-muted-foreground">Opens the patient form in comfortable mode, pre-filled with his answers. A banner reminds you it's a simulation; nothing is sent.</p>
        <Button asChild size="lg"><Link to="/intake?mode=comfortable&simulation=hedi&fresh=1"><FlaskConical aria-hidden />Try it as Hédi</Link></Button>
        <div>
          <h3 className="mt-2 text-sm font-semibold">Limits of this simulation</h3>
          <ul className="mt-1 list-disc space-y-0.5 pl-5 text-sm text-muted-foreground">{sim.limits.map((l) => <li key={l}>{l}</li>)}</ul>
        </div>
      </section>

      <Disclaimer />
    </div>
  );
}
