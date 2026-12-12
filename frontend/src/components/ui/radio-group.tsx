import * as React from "react";
import * as RadioGroupPrimitive from "@radix-ui/react-radio-group";
import { cn } from "@/lib/utils";

export const RadioGroup = React.forwardRef<
  React.ElementRef<typeof RadioGroupPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof RadioGroupPrimitive.Root>
>(({ className, ...props }, ref) => (
  <RadioGroupPrimitive.Root ref={ref} className={cn("flex flex-wrap gap-2", className)} {...props} />
));
RadioGroup.displayName = "RadioGroup";

/** A radio rendered as a labelled pill: the whole pill is the click target. */
export const RadioPill = React.forwardRef<
  React.ElementRef<typeof RadioGroupPrimitive.Item>,
  React.ComponentPropsWithoutRef<typeof RadioGroupPrimitive.Item> & { label: string }
>(({ className, label, ...props }, ref) => (
  <RadioGroupPrimitive.Item
    ref={ref}
    className={cn(
      "inline-flex h-10 items-center gap-2 rounded-md border border-input bg-card px-3.5 text-sm",
      "hover:bg-muted data-[state=checked]:border-primary data-[state=checked]:bg-primary/8 data-[state=checked]:font-medium",
      "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring",
      className,
    )}
    {...props}
  >
    <span className="flex size-4 items-center justify-center rounded-full border border-input bg-card" aria-hidden>
      <RadioGroupPrimitive.Indicator className="size-2 rounded-full bg-primary" />
    </span>
    {label}
  </RadioGroupPrimitive.Item>
));
RadioPill.displayName = "RadioPill";
