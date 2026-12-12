import { forwardRef, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

/**
 * Day / Month / Year boxes instead of the browser date picker (whose format and wheel
 * depend on the device). Typing "14031955" or "14/03/1955" fills all three; pasting works too.
 * Value: ISO "YYYY-MM-DD" when complete and real, null when empty, "!dd/mm/yyyy" when impossible.
 */
type Parts = [string, string, string];
const LEN = [2, 2, 4] as const;
const NAMES = ["Day", "Month", "Year"] as const;
const HINTS = ["DD", "MM", "YYYY"] as const;

function split(v: string | null | undefined): Parts {
  if (!v) return ["", "", ""];
  if (v.startsWith("!")) {
    const [d = "", m = "", y = ""] = v.slice(1).split("/");
    return [d, m, y];
  }
  const [y, m, d] = v.split("-");
  return [d ?? "", m ?? "", y ?? ""];
}

function join([d, m, y]: Parts): string | null {
  if (!d && !m && !y) return null;
  const dd = Number(d), mm = Number(m), yy = Number(y);
  const real = y.length === 4 && mm >= 1 && mm <= 12 && dd >= 1 &&
    new Date(yy, mm - 1, dd).getMonth() === mm - 1 && dd <= 31;
  return real ? `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}` : `!${d}/${m}/${y}`;
}

export const DateParts = forwardRef<HTMLInputElement, {
  id: string;
  value: string | null | undefined;
  onChange: (v: string | null) => void;
  onBlur?: () => void;
  "aria-describedby"?: string;
  "aria-invalid"?: boolean;
}>(function DateParts({ id, value, onChange, onBlur, ...aria }, ref) {
  const [parts, setParts] = useState<Parts>(() => split(value));
  const refs = [useRef<HTMLInputElement>(null), useRef<HTMLInputElement>(null), useRef<HTMLInputElement>(null)];

  // Follow outside changes (form reset, draft restored) without fighting the user's typing.
  useEffect(() => {
    if (join(parts) !== (value ?? null)) setParts(split(value));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  const set = (next: Parts) => { setParts(next); onChange(join(next)); };

  const onInput = (i: number, raw: string) => {
    const digits = raw.replace(/\D/g, "").slice(0, LEN[i]);
    const next = [...parts] as Parts;
    next[i] = digits;
    set(next);
    if (digits.length === LEN[i] && i < 2) refs[i + 1].current?.focus();
  };

  const onKeyDown = (i: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (["/", ".", "-", " "].includes(e.key)) {
      e.preventDefault();
      if (parts[i] && i < 2) refs[i + 1].current?.focus();
    } else if (e.key === "Backspace" && !parts[i] && i > 0) {
      refs[i - 1].current?.focus();
    }
  };

  const onPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const m = e.clipboardData.getData("text").match(/(\d{1,2})\D+(\d{1,2})\D+(\d{4})/);
    if (m) { e.preventDefault(); set([m[1], m[2], m[3]]); refs[2].current?.focus(); }
  };

  return (
    <div className="flex items-end gap-2" onBlur={onBlur}>
      {NAMES.map((name, i) => (
        <div key={name} className="flex flex-col gap-1">
          <label htmlFor={`${id}-${name.toLowerCase()}`} className="date-part-label text-xs text-muted-foreground">{name}</label>
          <input
            ref={(el) => {
              (refs[i] as React.MutableRefObject<HTMLInputElement | null>).current = el;
              if (i === 0) { if (typeof ref === "function") ref(el); else if (ref) ref.current = el; }
            }}
            id={`${id}-${name.toLowerCase()}`}
            inputMode="numeric"
            autoComplete={i === 0 ? "bday-day" : i === 1 ? "bday-month" : "bday-year"}
            placeholder={HINTS[i]}
            maxLength={LEN[i]}
            value={parts[i]}
            onChange={(e) => onInput(i, e.target.value)}
            onKeyDown={(e) => onKeyDown(i, e)}
            onPaste={onPaste}
            aria-describedby={aria["aria-describedby"]}
            aria-invalid={aria["aria-invalid"]}
            className={cn(
              "h-10 rounded-md border border-input bg-card px-3 text-center text-sm tabular-nums placeholder:text-muted-foreground",
              "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring aria-[invalid=true]:border-destructive",
              i === 2 ? "w-24" : "w-16",
            )}
          />
        </div>
      ))}
    </div>
  );
});
