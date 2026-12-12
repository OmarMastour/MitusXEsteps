import * as React from "react";
import * as AD from "@radix-ui/react-alert-dialog";
import { buttonClass } from "./button-class";
import { cn } from "@/lib/utils";

export const AlertDialog = AD.Root;
export const AlertDialogTrigger = AD.Trigger;
export const AlertDialogCancel = ({ className, ...p }: React.ComponentPropsWithoutRef<typeof AD.Cancel>) => (
  <AD.Cancel className={cn(buttonClass("outline"), className)} {...p} />
);
export const AlertDialogAction = ({ className, ...p }: React.ComponentPropsWithoutRef<typeof AD.Action>) => (
  <AD.Action className={cn(buttonClass("destructive"), className)} {...p} />
);

export function AlertDialogContent({ title, description, children }: {
  title: string; description: React.ReactNode; children: React.ReactNode;
}) {
  return (
    <AD.Portal>
      <AD.Overlay className="fixed inset-0 z-50 bg-black/40" />
      <AD.Content className="fixed left-1/2 top-1/2 z-50 w-[min(92vw,28rem)] -translate-x-1/2 -translate-y-1/2 rounded-lg border bg-card p-6 shadow-xl">
        <AD.Title className="text-lg font-semibold">{title}</AD.Title>
        <AD.Description className="mt-2 text-sm text-muted-foreground">{description}</AD.Description>
        <div className="mt-6 flex justify-end gap-2">{children}</div>
      </AD.Content>
    </AD.Portal>
  );
}
