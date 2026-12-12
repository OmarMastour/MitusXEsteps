// Plain class strings for elements that are not <Button> (e.g. Radix dialog actions).
const base =
  "inline-flex h-10 items-center justify-center gap-2 rounded-md px-4 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";
const variants = {
  outline: "border border-input bg-card hover:bg-muted",
  destructive: "bg-destructive text-white hover:bg-destructive/90",
} as const;
export const buttonClass = (v: keyof typeof variants) => `${base} ${variants[v]}`;
