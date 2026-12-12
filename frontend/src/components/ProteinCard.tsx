import { Beef } from "lucide-react";
import { api } from "@/api";
import { useApi } from "@/lib/useApi";
import { CollapsibleCard } from "@/components/CollapsibleCard";
import { Badge } from "@/components/ui/badge";

/** Rough protein estimate vs the ESPEN target. From the form only; never the DNA report. */
export function ProteinCard({ patientId }: { patientId: string }) {
  const { data: g } = useApi(() => api.getProtein(patientId), [patientId]);
  const summary = !g ? "Loading…" : !g.available ? g.reason
    : `About ${Math.round(g.estimate_g_per_day!)} g/day vs a target of ${Math.round(g.target_g_per_day![0])}–${Math.round(g.target_g_per_day![1])} g/day (gap ${Math.round(g.gap_g_per_day![0])}–${Math.round(g.gap_g_per_day![1])} g).`;
  return (
    <CollapsibleCard title="Protein gap" icon={<Beef className="size-5" />}
      badge={<Badge variant="outline">Estimate – for the dietitian to adjust</Badge>} summary={summary}>
      {g?.available && (
        <div className="flex flex-col gap-4 text-sm">
          <p>
            Target <strong>{g.target_g_per_kg![0]}–{g.target_g_per_kg![1]} g/kg/day</strong> × {g.weight_kg} kg ={" "}
            <strong>{g.target_g_per_day![0]}–{g.target_g_per_day![1]} g/day</strong>. {g.source}
          </p>
          <table className="w-full text-left tabular-nums">
            <caption className="sr-only">How the intake estimate is counted</caption>
            <thead className="text-xs text-muted-foreground">
              <tr><th scope="col" className="py-1 font-medium">From the form</th><th scope="col" className="py-1 text-right font-medium">g/day</th></tr>
            </thead>
            <tbody>
              {g.breakdown!.map((b) => (
                <tr key={b.source} className="border-t align-top">
                  <th scope="row" className="py-1.5 pr-2 font-normal">
                    <span className="capitalize">{b.source}</span> · {b.servings}
                    <span className="block text-xs text-muted-foreground">Assumes {b.assumption}</span>
                  </th>
                  <td className="py-1.5 text-right">{b.g_per_day}</td>
                </tr>
              ))}
              <tr className="border-t font-semibold"><th scope="row" className="py-1.5">Estimated intake</th><td className="py-1.5 text-right">{g.estimate_g_per_day}</td></tr>
            </tbody>
          </table>
          {g.missing!.length > 0 && <p className="text-muted-foreground">Not answered on the form, so not counted: {g.missing!.join(", ")}.</p>}
          <div>
            <p className="font-medium">{g.texture ? "Soft, easy-to-chew options (chewing problems on the form)" : "Options"}</p>
            <ul className="mt-1.5 grid gap-1 sm:grid-cols-2">
              {g.options!.map((o) => <li key={o.food} className="flex justify-between gap-2 rounded-md bg-muted px-2.5 py-1.5"><span>{o.food}</span><span className="whitespace-nowrap tabular-nums text-muted-foreground">≈{o.protein_g} g</span></li>)}
            </ul>
          </div>
          <p className="text-xs text-muted-foreground">{g.caveat} The DNA report is not used.</p>
        </div>
      )}
    </CollapsibleCard>
  );
}
