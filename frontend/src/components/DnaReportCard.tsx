import { useState } from "react";
import { Dna, ShieldAlert, Trash2 } from "lucide-react";
import { api, ApiError } from "@/api";
import type { DnaReport } from "@/types";
import { fmtDate } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { CollapsibleCard } from "./CollapsibleCard";

/**
 * Special-category data (GDPR Art. 9): fetched only when the clinician opens the card,
 * and every read is logged by the API. Nothing here feeds a rule.
 */
export function DnaReportCard({ patientId }: { patientId: string }) {
  const [report, setReport] = useState<DnaReport | null>(null);
  const [state, setState] = useState<"idle" | "loading" | "missing" | "error" | "ready">("idle");
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setState("loading");
    try {
      setReport(await api.getDna(patientId));
      setState("ready");
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) setState("missing");
      else { setError((e as Error).message); setState("error"); }
    }
  };

  const setConsent = async (v: string) => {
    const consent = v === "" ? null : v === "yes";
    setReport(await api.setDnaConsent(patientId, consent));
  };

  const remove = async () => {
    await api.deleteDna(patientId);
    setReport(null);
    setState("missing");
  };

  return (
    <CollapsibleCard
      title="Patient-supplied DNA wellness report (not used)"
      icon={<Dna className="size-5" />}
      badge={<Badge variant="outline">Not used in flags</Badge>}
      summary="Consumer wellness test, if the patient brought one; kept only at their request. It never feeds any rule, flag or advice."
      onOpenChange={(o) => { if (o && state === "idle") void load(); }}
    >
      {state === "loading" && <p className="text-sm text-muted-foreground" aria-live="polite">Loading…</p>}
      {state === "error" && <p role="alert" className="text-sm text-destructive">Could not load: {error}</p>}
      {state === "missing" && <p className="text-sm text-muted-foreground">No DNA report on file (none supplied, or deleted on request).</p>}
      {state === "ready" && report && (
        <div className="flex flex-col gap-5 text-sm">
          <p className="flex items-start gap-2 rounded-md border border-dashed px-3 py-2 font-medium">
            <ShieldAlert className="mt-0.5 size-4 shrink-0" aria-hidden />{report.label}
          </p>

          <div>
            <h3 className="mb-2 font-semibold">If the patient asks about it</h3>
            <blockquote className="border-l-4 border-primary/40 bg-muted/60 px-4 py-3 leading-relaxed">
              {report.guidance.if_patient_asks}
            </blockquote>
          </div>

          <div>
            <h3 className="mb-2 font-semibold">Clinical reasons to act on instead</h3>
            <ul className="list-disc space-y-1 pl-5">
              {report.guidance.clinical_reasons_instead.map((r) => <li key={r}>{r}</li>)}
            </ul>
          </div>

          <div>
            <h3 className="mb-2 font-semibold">
              What the report says <span className="font-normal text-muted-foreground">
                ({report.report.vendor}, “{report.report.customer_name_on_report}”, report {fmtDate(report.report.report_date)})
              </span>
            </h3>
            <div className="overflow-x-auto rounded-md border">
              <table className="w-full text-left">
                <thead className="bg-muted">
                  <tr>{["Gene", "Result", "Vendor recommendation", "Vendor's evidence"].map((h) => <th key={h} scope="col" className="px-3 py-2 font-medium">{h}</th>)}</tr>
                </thead>
                <tbody>
                  {report.report.results.map((r) => (
                    <tr key={r.gene} className="border-t align-top">
                      <th scope="row" className="px-3 py-2 font-medium">{r.gene}<span className="block text-xs font-normal text-muted-foreground">{r.rsid}</span></th>
                      <td className="px-3 py-2">{r.genotype}</td>
                      <td className="px-3 py-2">{r.recommendation}</td>
                      <td className="px-3 py-2">{r.evidence_level}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="flex flex-wrap items-end justify-between gap-4 border-t pt-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="dna-consent">Patient consents to sharing this report</Label>
              <select
                id="dna-consent"
                className="h-10 rounded-md border border-input bg-card px-3 text-sm"
                value={report.consent_to_share == null ? "" : report.consent_to_share ? "yes" : "no"}
                onChange={(e) => void setConsent(e.target.value)}
              >
                <option value="">Not recorded</option>
                <option value="yes">Yes</option>
                <option value="no">No</option>
              </select>
            </div>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="outline" className="text-destructive"><Trash2 aria-hidden />Delete report</Button>
              </AlertDialogTrigger>
              <AlertDialogContent title="Delete the DNA report?"
                description="This permanently removes the genetic data from the patient record (e.g. at the patient's request). Flags are not affected.">
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={() => void remove()}>Delete permanently</AlertDialogAction>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </div>
      )}
    </CollapsibleCard>
  );
}
