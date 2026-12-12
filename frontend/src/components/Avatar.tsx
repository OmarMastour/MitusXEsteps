import portraits from "virtual:persona-portraits";
import { cn } from "@/lib/utils";

/** Deterministic hue from the patient id, so each person keeps the same colours. */
function hue(id: string) {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) % 360;
  return h;
}

const initials = (name: string) =>
  name.split(/\s+/).filter(Boolean).map((p) => p[0]).slice(0, 2).join("").toUpperCase();

/**
 * Portrait if an AI-generated one was added (public/personas/<id>.webp), else a locally drawn
 * initials avatar. Both carry a small tag so nobody mistakes them for a photo of a real person.
 */
export function Avatar({ id, name, size = 56, tag = false, className }: {
  id: string; name: string; size?: number; tag?: boolean; className?: string;
}) {
  const file = `${id}.webp`;
  const hasPortrait = portraits.includes(file);
  const h = hue(id);
  return (
    <figure className={cn("relative inline-flex shrink-0 flex-col items-center gap-1", className)}>
      {hasPortrait ? (
        <img src={`/personas/${file}`} alt={`Portrait of ${name} (AI-generated, fictional)`} width={size} height={size}
          className="rounded-full object-cover ring-2 ring-card shadow-soft" style={{ width: size, height: size }} />
      ) : (
        <svg width={size} height={size} viewBox="0 0 64 64" role="img" aria-label={`Avatar for ${name} (fictional person)`}
          className="rounded-full shadow-soft">
          <defs>
            <linearGradient id={`g-${id}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor={`hsl(${h} 45% 82%)`} />
              <stop offset="1" stopColor={`hsl(${(h + 40) % 360} 40% 62%)`} />
            </linearGradient>
          </defs>
          <circle cx="32" cy="32" r="32" fill={`url(#g-${id})`} />
          <circle cx="32" cy="70" r="26" fill={`hsl(${h} 35% 96% / 0.35)`} />
          <text x="32" y="33" textAnchor="middle" dominantBaseline="central" fontSize="22" fontWeight="600"
            fill={`hsl(${h} 45% 18%)`} style={{ fontFamily: "var(--font-display)" }}>{initials(name)}</text>
        </svg>
      )}
      {tag && (
        <figcaption className="whitespace-nowrap rounded-full bg-muted px-2 py-0.5 text-[0.6875rem] font-medium text-muted-foreground">
          {hasPortrait ? "AI-generated · fictional" : "Avatar · fictional"}
        </figcaption>
      )}
    </figure>
  );
}
