import * as Dialog from "@radix-ui/react-dialog";
import { Link } from "react-router-dom";
import { ArrowRight, X } from "lucide-react";
import type { Profile, RosterEntry } from "@/types";
import { Avatar } from "@/components/Avatar";
import { SyntheticBadge } from "@/components/SyntheticBadge";
import { buttonClass } from "@/components/ui/button-class";

const NOT_RECORDED = <span className="italic text-muted-foreground">Not recorded</span>;

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd>{children ?? NOT_RECORDED}</dd>
    </div>
  );
}

/** Side sheet with the full (non-clinical) profile. Radix Dialog: focus trap, Esc to close, focus returns. */
export function ProfileDrawer({ entry, profile, open, onOpenChange, returnFocus }: {
  entry: RosterEntry; profile: Profile | null; open: boolean; onOpenChange: (o: boolean) => void;
  returnFocus?: HTMLElement | null;
}) {
  const p = profile;
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="drawer-overlay fixed inset-0 z-40 bg-foreground/30 backdrop-blur-[2px]" />
        <Dialog.Content
          onCloseAutoFocus={(e) => { if (returnFocus) { e.preventDefault(); returnFocus.focus(); } }}
          className="drawer fixed inset-y-0 right-0 z-50 flex w-[min(30rem,100vw)] flex-col overflow-y-auto border-l bg-card shadow-2xl focus:outline-none">
          <div className="hero-surface flex items-start gap-4 border-b p-6">
            <Avatar id={entry.id} name={entry.full_name} size={72} tag />
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <Dialog.Title className="font-display text-2xl font-semibold">{entry.full_name}</Dialog.Title>
              <Dialog.Description className="text-sm text-muted-foreground">
                {entry.age ?? "—"} y · {entry.sex === "F" ? "Female" : entry.sex === "M" ? "Male" : "Sex not recorded"} · File {entry.file}
              </Dialog.Description>
              <SyntheticBadge synthetic={entry.synthetic} label={entry.label} className="mt-1 self-start" />
            </div>
            <Dialog.Close className={buttonClass({ variant: "ghost", size: "icon" })} aria-label="Close profile">
              <X aria-hidden />
            </Dialog.Close>
          </div>
          {!p ? (
            <p className="p-6 text-muted-foreground" aria-live="polite">Loading profile…</p>
          ) : (
            <dl className="flex flex-col gap-5 p-6 text-[0.9375rem] leading-relaxed">
              <Row label="Story">{p.story}</Row>
              <Row label="Background">{p.background}</Row>
              <Row label="Living situation">{p.living}</Row>
              <Row label="Habits">
                {p.habits.length ? <ul className="list-disc pl-5">{p.habits.map((h) => <li key={h}>{h}</li>)}</ul> : null}
              </Row>
              <Row label="Mobility">{p.mobility}</Row>
              <Row label="Medicines (plain words)">
                {p.medicines.length ? <ul className="list-disc pl-5">{p.medicines.map((m) => <li key={m}>{m}</li>)}</ul> : null}
              </Row>
              <Row label="Goals, in their words">{p.goals}</Row>
              <Row label="Worries, in their words">{p.worries}</Row>
              {p.sex_source && <p className="text-xs text-muted-foreground">Sex: {p.sex_source}</p>}
              <p className="rounded-lg bg-muted p-3 text-sm text-muted-foreground">
                {entry.synthetic
                  ? "Everything on this page is invented for testing the app. It is not a real person."
                  : "Only facts from the given input files are shown. Anything they do not say is left as “Not recorded”."}
                {" "}The profile is context only: it never feeds a rule or a flag.
              </p>
            </dl>
          )}
          <div className="mt-auto flex flex-wrap gap-2 border-t p-6">
            <Link to={`/clinician/${entry.id}`} className={buttonClass()}>
              Open clinician view <ArrowRight aria-hidden />
            </Link>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
