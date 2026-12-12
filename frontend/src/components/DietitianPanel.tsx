import { useState } from "react";
import { useForm, Controller } from "react-hook-form";
import { Save, Signature } from "lucide-react";
import { api } from "@/api";
import type { DietitianSection, FormRecord } from "@/types";
import { fmtDateTime } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

/** Paper section 5 "For the dietitian": notes, name, sign-off. Clinician view only. */
export function DietitianPanel({ rec, onSaved }: { rec: FormRecord; onSaved: (r: FormRecord) => void }) {
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const { register, control, handleSubmit, watch, formState: { isSubmitting, isDirty } } = useForm<DietitianSection>({
    values: rec.dietitian,
  });
  const signed = watch("signed_off");
  const name = watch("dietitian_name");

  const save = handleSubmit(async (v) => {
    setMsg(null);
    if (v.signed_off && !v.dietitian_name?.trim()) {
      setMsg({ ok: false, text: "Add your name before signing off." });
      return;
    }
    try {
      const r = await api.saveDietitian(rec.patient_id, { ...v, notes: v.notes || null, dietitian_name: v.dietitian_name || null });
      onSaved(r);
      setMsg({ ok: true, text: "Saved." });
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    }
  });

  return (
    <section aria-labelledby="diet-title" className="rounded-lg border bg-card p-5 shadow-[0_1px_2px_rgba(20,33,43,0.05)] sm:p-6">
      <h2 id="diet-title" className="text-lg font-semibold">5. For the dietitian</h2>
      <p className="text-sm text-muted-foreground">Notes and sign-off. Not visible on the patient form.</p>
      <form className="mt-4 flex flex-col gap-4" onSubmit={save} noValidate>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="diet-notes">Notes</Label>
          <Textarea id="diet-notes" rows={5} {...register("notes")} />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="diet-name">Dietitian name</Label>
          <Input id="diet-name" autoComplete="name" {...register("dietitian_name")} />
        </div>
        <div className="flex items-center gap-3">
          <Controller name="signed_off" control={control} render={({ field }) => (
            <Checkbox id="diet-sign" checked={field.value} onCheckedChange={(c) => field.onChange(c === true)} />
          )} />
          <Label htmlFor="diet-sign" className="flex items-center gap-1.5">
            <Signature className="size-4" aria-hidden />Sign off{name ? ` as ${name}` : ""}
          </Label>
        </div>
        {rec.dietitian.signed_off && rec.dietitian.signed_off_at && (
          <p className="text-sm text-muted-foreground">
            Signed off by {rec.dietitian.dietitian_name} on {fmtDateTime(rec.dietitian.signed_off_at)}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" disabled={isSubmitting || !isDirty}><Save aria-hidden />{signed && !rec.dietitian.signed_off ? "Save and sign" : "Save"}</Button>
          {msg && <p role={msg.ok ? "status" : "alert"} className={msg.ok ? "text-sm text-muted-foreground" : "text-sm font-medium text-destructive"}>{msg.text}</p>}
        </div>
      </form>
    </section>
  );
}
