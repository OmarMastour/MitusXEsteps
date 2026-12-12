import { useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, CircleCheck, CircleX, Dna, Eye, EyeOff, ShieldCheck, UserCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Mistake = { n: number; quote: string; wrong: string; fix: string; see: { label: string; to: string } };

const CLIN = "/clinician/ZFC-0417";
const MISTAKES: Mistake[] = [
  { n: 1, quote: "ACTN3 XX → 30% more protein",
    wrong: "A common variant (~18% of Europeans) linked to sprint performance, not protein needs. “30% more” has no baseline.",
    fix: "Base protein on his clinical picture: age, weight loss, low intake, chewing. DNA report stored, not used.",
    see: { label: "DNA card: “not used”", to: CLIN } },
  { n: 2, quote: "1.6 g/kg/day",
    wrong: "Comes from the wrong reason, and is above the usual range for older adults without a kidney check.",
    fix: "Suggest 1.2–1.5 g/kg/day (≈ 82–102 g at 68 kg); he eats ≈ 32 g today.",
    see: { label: "Protein gap card", to: CLIN } },
  { n: 3, quote: "…automatically",
    wrong: "No professional review and nobody accountable for the decision.",
    fix: "The app suggests a range; the dietitian confirms it and records a reason.",
    see: { label: "Accept / Dismiss with a note", to: CLIN } },
  { n: 4, quote: "Identity in the same table as DNA",
    wrong: "Genetic data is special-category under GDPR Art. 9. Mixing it with identity widens access and blocks separate deletion.",
    fix: "Separate table linked by patient ID, logged access, consent recorded, deletable on its own.",
    see: { label: "DNA card: delete button", to: CLIN } },
  { n: 5, quote: "Send him the plan directly",
    wrong: "Unreviewed errors, his preferences and dentures ignored, nobody to explain it.",
    fix: "The dietitian reviews it with him and signs off; only then is the handout produced.",
    see: { label: "Handout (after sign-off)", to: "/handout/ZFC-0417" } },
  { n: 6, quote: "74 → 68 kg is normal",
    wrong: "That is −8.1% in 6 months. Over 5% is a malnutrition criterion (GLIM / MUST), not normal ageing.",
    fix: "Flag for dietitian review (rule R1) and look for the causes: dentures, appetite, less walking since the fall.",
    see: { label: "Flag R1 · Review", to: CLIN } },
];

// The flawed answer, split so each mistake can be highlighted in place.
const ANSWER: (string | number)[] = [
  "Hédi has the ACTN3 XX result, so ", 1, "his muscles need 30% more protein", 0, ": set his target to ", 2, "1.6 g per kg per day", 0, " ", 3, "automatically", 0, ". ",
  4, "Keep his name, birth date and file number in the same table as his DNA data", 0, ", so the dietitian finds his file quickly. ",
  5, "The app should send him the new diet plan directly", 0, ", to save the dietitian’s time. ",
  6, "His weight went from 74 to 68 kg in 6 months, which is normal at his age", 0, ".",
];

function Answer({ revealed, active, onPick }: { revealed: boolean; active: number | null; onPick: (n: number) => void }) {
  const out: React.ReactNode[] = [];
  for (let i = 0; i < ANSWER.length; i++) {
    const part = ANSWER[i];
    if (typeof part === "number" && part > 0) {
      const text = ANSWER[i + 1] as string;
      i += 2; // skip text and the closing 0
      out.push(revealed ? (
        <button key={i} type="button" onClick={() => onPick(part)} aria-label={`Mistake ${part}: ${text}`}
          className={cn("rounded px-0.5 text-left underline decoration-strong decoration-wavy decoration-2 underline-offset-4 transition-colors",
            active === part ? "bg-strong-bg text-strong-fg" : "hover:bg-strong-bg/70")}>
          <sup className="mr-0.5 font-sans text-xs font-bold text-strong">{part}</sup>{text}
        </button>
      ) : <span key={i}>{text}</span>);
    } else if (typeof part === "string") out.push(<span key={i}>{part}</span>);
  }
  return <>{out}</>;
}

export default function SpotMistakes() {
  const [revealed, setRevealed] = useState(false);
  const [active, setActive] = useState<number | null>(null);

  const pick = (n: number) => {
    setActive(n);
    const el = document.getElementById(`mistake-${n}`);
    el?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "center" });
    el?.focus({ preventScroll: true });
  };

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-2">
        <p className="text-sm font-medium text-primary">Exercise · Hédi’s case</p>
        <h1 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">Spot the mistakes</h1>
        <p className="max-w-2xl text-muted-foreground">This answer has 3 to 5 mistakes, says the brief. We found 6. Try first, then reveal them.</p>
      </header>

      <section aria-labelledby="answer-title" className="hero-surface rounded-2xl border p-6 shadow-soft sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="answer-title" className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">The answer to check</h2>
          <Button type="button" variant={revealed ? "outline" : "default"} onClick={() => { setRevealed((r) => !r); setActive(null); }}>
            {revealed ? <><EyeOff aria-hidden />Hide the mistakes</> : <><Eye aria-hidden />Reveal the 6 mistakes</>}
          </Button>
        </div>
        <blockquote className="mt-4 border-l-4 border-primary/40 pl-5 text-lg font-medium leading-relaxed sm:text-xl">
          <Answer revealed={revealed} active={active} onPick={pick} />
        </blockquote>
        {revealed && <p className="mt-3 text-sm text-muted-foreground">Click an underlined part to jump to its explanation.</p>}
      </section>

      <AnimatePresence>
        {revealed && (
          <motion.section key="list" aria-label="The mistakes, explained" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="grid gap-5 md:grid-cols-2">
            {MISTAKES.map((m, i) => (
              <motion.article key={m.n} id={`mistake-${m.n}`} tabIndex={-1}
                initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, delay: i * 0.05 }}
                className={cn("flex flex-col gap-4 rounded-2xl border bg-card p-5 shadow-soft outline-none transition-shadow sm:p-6",
                  active === m.n && "ring-2 ring-strong/60")}>
                <div className="flex items-center gap-3">
                  <span className="font-display flex size-10 shrink-0 items-center justify-center rounded-full bg-strong-bg text-lg font-semibold text-strong-fg" aria-hidden>{m.n}</span>
                  <h3 className="text-lg font-semibold leading-snug">“{m.quote}”</h3>
                </div>
                <div className="flex gap-3 rounded-xl bg-strong-bg/60 p-3">
                  <CircleX className="mt-0.5 size-5 shrink-0 text-strong" aria-hidden />
                  <p className="text-[0.9375rem]"><span className="font-semibold text-strong-fg">Wrong: </span>{m.wrong}</p>
                </div>
                <div className="flex gap-3 rounded-xl bg-success/10 p-3">
                  <CircleCheck className="mt-0.5 size-5 shrink-0 text-success" aria-hidden />
                  <p className="text-[0.9375rem]"><span className="font-semibold text-success">Fix: </span>{m.fix}</p>
                </div>
                <Link to={m.see.to} className="mt-auto inline-flex items-center gap-1.5 self-start text-sm font-medium text-primary underline-offset-4 hover:underline">
                  See it in the app: {m.see.label}<ArrowRight className="size-4" aria-hidden />
                </Link>
              </motion.article>
            ))}
          </motion.section>
        )}
      </AnimatePresence>

      <section aria-label="Principles" className="grid gap-4 sm:grid-cols-3">
        {[
          { icon: UserCheck, title: "The app suggests; the dietitian decides", text: "No target, flag or plan is applied without a person." },
          { icon: Dna, title: "DNA report: stored, not used", text: "Clinical facts drive nutrition advice, not wellness genetics." },
          { icon: ShieldCheck, title: "Genetic data kept apart", text: "Own table, logged access, consent, delete on its own." },
        ].map(({ icon: Icon, title, text }) => (
          <div key={title} className="flex gap-3 rounded-2xl border bg-card p-5 shadow-soft">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><Icon className="size-5" aria-hidden /></span>
            <div><p className="font-semibold">{title}</p><p className="text-sm text-muted-foreground">{text}</p></div>
          </div>
        ))}
      </section>
    </div>
  );
}
