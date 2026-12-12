import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "motion/react";
import { ArrowRight, CircleCheck, Footprints, IdCard, RotateCw, Users } from "lucide-react";
import { api } from "@/api";
import type { Profile, RosterEntry } from "@/types";
import { useApi } from "@/lib/useApi";
import { LEVEL } from "@/lib/levels";
import { cn, fmtDate } from "@/lib/utils";
import { Avatar } from "@/components/Avatar";
import { Badge } from "@/components/ui/badge";
import { Sparkline } from "@/components/Sparkline";
import { ProfileDrawer } from "@/components/ProfileDrawer";
import { SyntheticBadge } from "@/components/SyntheticBadge";
import { buttonClass } from "@/components/ui/button-class";
import { CountUp } from "@/components/motion/CountUp";

const SEX = { F: "Female", M: "Male" } as const;

function FlagBadges({ entry }: { entry: RosterEntry }) {
  if (entry.flags.length === 0) {
    return <Badge variant="outline"><CircleCheck aria-hidden />No flags</Badge>;
  }
  return (
    <>
      {entry.flags.map((f) => {
        const lv = LEVEL[f.level];
        const Icon = lv.icon;
        return (
          <Badge key={f.rule_id} variant={lv.badge} title={f.title}>
            <Icon aria-hidden />{f.rule_id} · {lv.label}
            <span className="sr-only">: {f.title}{f.decided ? ", decision recorded" : ", no decision yet"}</span>
          </Badge>
        );
      })}
    </>
  );
}

function PatientCard({ entry, onProfile, index, featured = false }: { entry: RosterEntry; onProfile: () => void; index: number; featured?: boolean }) {
  const top = entry.flags[0]?.level;
  return (
    <motion.li
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: "easeOut", delay: Math.min(index, 8) * 0.05 }}
      className={cn(
        "group relative flex flex-col gap-4 rounded-2xl border border-l-4 bg-card p-5 shadow-soft transition-shadow hover:shadow-md",
        "has-[a[data-card-link]:focus-visible]:ring-2 has-[a[data-card-link]:focus-visible]:ring-ring",
        top ? LEVEL[top].bar : "border-l-border",
        featured && "ring-1 ring-primary/30",
      )}
      data-patient={entry.id}
    >
      <div className="flex items-start gap-4">
        <Avatar id={entry.id} name={entry.full_name} size={56} />
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <h2 className="font-display text-xl font-semibold leading-tight">
            {/* Stretched link: the whole card opens the clinician view; buttons below sit above it. */}
            <Link to={`/clinician/${entry.id}`} data-card-link
              className="after:absolute after:inset-0 after:rounded-2xl after:content-[''] focus-visible:outline-none group-hover:text-primary">
              {entry.full_name}
            </Link>
          </h2>
          <p className="text-sm text-muted-foreground">
            {entry.age ?? "—"} y · {entry.sex ? SEX[entry.sex] : "Sex not recorded"} · <span className="tabular-nums">{entry.file}</span>
          </p>
        </div>
      </div>

      {entry.story && <p className="line-clamp-2 text-[0.9375rem] leading-snug">{entry.story}</p>}

      <ul className="flex flex-wrap gap-1.5" aria-label="From the form">
        {entry.chips.map((c) => (
          <li key={c} className="rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-foreground">{c}</li>
        ))}
      </ul>

      <Sparkline series={entry.steps_series} falls={entry.falls} />

      <div className="flex flex-wrap gap-1.5" aria-label="Flags">
        <FlagBadges entry={entry} />
      </div>

      <div className="relative z-10 mt-auto flex flex-wrap items-center justify-between gap-2 border-t pt-3">
        <SyntheticBadge synthetic={entry.synthetic} label={entry.synthetic ? "Synthetic persona – fictional data" : "Exercise case"} />
        <div className="flex flex-wrap gap-1.5">
          <button type="button" onClick={onProfile} className={buttonClass({ variant: "outline", size: "sm" })}
            aria-haspopup="dialog">
            <IdCard aria-hidden />Profile<span className="sr-only"> of {entry.full_name}</span>
          </button>
          <Link to={`/clinician/${entry.id}`} className={buttonClass({ variant: "default", size: "sm" })}>
            Open clinician view<span className="sr-only"> for {entry.full_name}</span><ArrowRight aria-hidden />
          </Link>
        </div>
      </div>
    </motion.li>
  );
}

function RosterSkeleton() {
  return (
    <ul className="grid gap-5 md:grid-cols-2 xl:grid-cols-3" aria-hidden>
      {Array.from({ length: 6 }, (_, i) => (
        <li key={i} className="flex flex-col gap-4 rounded-2xl border bg-card p-5">
          <div className="flex items-center gap-4">
            <div className="skeleton size-14 rounded-full" />
            <div className="flex flex-1 flex-col gap-2"><div className="skeleton h-5 w-2/3" /><div className="skeleton h-4 w-1/2" /></div>
          </div>
          <div className="skeleton h-4 w-full" />
          <div className="skeleton h-12 w-full" />
          <div className="flex gap-2"><div className="skeleton h-6 w-24 rounded-full" /><div className="skeleton h-6 w-20 rounded-full" /></div>
        </li>
      ))}
    </ul>
  );
}

export default function Roster() {
  const roster = useApi(() => api.getRoster(), []);
  const [selected, setSelected] = useState<RosterEntry | null>(null);
  const [open, setOpen] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(null);
  const trigger = useRef<HTMLElement | null>(null);

  const openProfile = (e: RosterEntry) => {
    trigger.current = document.activeElement as HTMLElement | null;
    setSelected(e);
    setOpen(true);
    setProfile(null);
    api.getProfile(e.id).then(setProfile).catch(() => setProfile(null));
  };

  const rows = roster.data ?? [];
  const hedi = rows.find((r) => r.id === "ZFC-0417");
  const others = rows.filter((r) => r.id !== "ZFC-0417");
  const count = (pred: (r: RosterEntry) => boolean) => rows.filter(pred).length;
  const summary = [
    { label: "with a strong flag", n: count((r) => r.flags.some((f) => f.level === "strong")), cls: "text-strong-fg" },
    { label: "review only", n: count((r) => r.flags.length > 0 && r.flags.every((f) => f.level !== "strong") && r.flags.some((f) => f.level === "review")), cls: "text-review-fg" },
    { label: "not enough data only", n: count((r) => r.flags.length > 0 && r.flags.every((f) => f.level === "insufficient_data")), cls: "text-foreground" },
    { label: "no flags", n: count((r) => r.flags.length === 0), cls: "text-foreground" },
  ];

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <p className="text-sm font-medium text-primary">Nutrition clinic · today's list</p>
        <h1 className="font-display text-3xl font-semibold sm:text-4xl">Patients</h1>
        <p className="max-w-3xl text-muted-foreground">
          Hédi first, then the other personas sorted for triage: strong flags first, then review, then not enough data.
        </p>
      </header>

      {roster.error ? (
        <div role="alert" className="flex flex-col items-start gap-3 rounded-2xl border border-destructive/40 bg-card p-6">
          <p className="font-semibold text-destructive">The patient list could not be loaded.</p>
          <p className="text-sm text-muted-foreground">{roster.error.message}. Is the API running on :8000?</p>
          <button type="button" className={buttonClass("outline")} onClick={() => void roster.reload()}>
            <RotateCw aria-hidden />Try again
          </button>
        </div>
      ) : !roster.data ? (
        <>
          <p className="sr-only" aria-live="polite">Loading patients…</p>
          <RosterSkeleton />
        </>
      ) : rows.length === 0 ? (
        <div className="rounded-2xl border bg-card p-8 text-center">
          <p className="font-semibold">No patients yet.</p>
          <p className="text-sm text-muted-foreground">Run <code>npm run seed</code> to load the demo patients.</p>
        </div>
      ) : (
        <>
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {summary.map((s) => (
              <div key={s.label} className="rounded-xl border bg-card px-4 py-3 shadow-soft">
                <dt className="text-sm text-muted-foreground">{s.label}</dt>
                <dd className={cn("font-display text-3xl font-semibold tabular-nums", s.cls)}><CountUp value={s.n} duration={0.6} /></dd>
              </div>
            ))}
          </dl>
          {hedi && (
            <section aria-labelledby="hedi-title" className="flex flex-col gap-3">
              <h2 id="hedi-title" className="font-display text-2xl font-semibold">Hédi · the exercise case</h2>
              <div className="grid gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
                <ul className="grid" aria-label="Exercise case">
                  <PatientCard entry={hedi} index={0} featured onProfile={() => openProfile(hedi)} />
                </ul>
                <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, delay: 0.05 }}
                  className="hero-surface flex flex-col gap-3 rounded-2xl border p-6 shadow-soft">
                  <span className="flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary"><Footprints className="size-6" aria-hidden /></span>
                  <h3 className="font-display text-xl font-semibold">Hédi's Journey Simulation</h3>
                  <p className="text-[0.9375rem] text-muted-foreground">
                    Hédi, 71, fills in the patient form on a tablet: where he slows down, what was measured, and the 3 fixes it led to.
                  </p>
                  <Link to="/simulation/hedi" className={cn(buttonClass({ variant: "default" }), "mt-auto self-start")}>
                    Open the simulation<ArrowRight aria-hidden />
                  </Link>
                </motion.div>
              </div>
            </section>
          )}
          <section aria-labelledby="others-title" className="flex flex-col gap-3">
            <div>
              <h2 id="others-title" className="font-display text-2xl font-semibold">Check other personas</h2>
              <p className="mt-1 flex items-start gap-2 text-sm text-muted-foreground">
                <Users className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
                <span><strong className="text-foreground">Synthetic personas – fictional data</strong>, generated to test the rules
                (healthy, borderline, low intake, insole rarely worn, frail). Avatars are drawn locally.</span>
              </p>
            </div>
            <ul className="grid gap-5 md:grid-cols-2 xl:grid-cols-3" aria-label="Synthetic personas, most urgent first">
              {others.map((e, i) => <PatientCard key={e.id} entry={e} index={i + 1} onProfile={() => openProfile(e)} />)}
            </ul>
          </section>
          <p className="text-xs text-muted-foreground">
            Latest data: {fmtDate(rows.map((r) => r.last_data_date ?? "").sort().at(-1))}. Flags are recalculated each time the list loads.
          </p>
        </>
      )}

      {selected && (
        <ProfileDrawer entry={selected} profile={profile} open={open} onOpenChange={setOpen}
          returnFocus={trigger.current} />
      )}
    </div>
  );
}
