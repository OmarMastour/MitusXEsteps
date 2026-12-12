// Plain class strings for elements that are not <Button> (links, Radix dialog actions).
const base =
  "inline-flex items-center justify-center gap-2 rounded-md text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [&_svg]:size-4 [&_svg]:shrink-0";
const variants = {
  default: "bg-primary text-primary-foreground hover:bg-primary/90",
  outline: "border border-input bg-card hover:bg-muted",
  ghost: "text-muted-foreground hover:bg-muted hover:text-foreground",
  destructive: "bg-destructive text-white hover:bg-destructive/90",
} as const;
const sizes = { default: "h-10 px-4", sm: "h-9 px-3", icon: "size-10" } as const;

type Variant = keyof typeof variants;
type Opts = { variant?: Variant; size?: keyof typeof sizes };

export const buttonClass = (v: Variant | Opts = "default") => {
  const { variant = "default", size = "default" } = typeof v === "string" ? { variant: v } : v;
  return `${base} ${variants[variant]} ${sizes[size]}`;
};
