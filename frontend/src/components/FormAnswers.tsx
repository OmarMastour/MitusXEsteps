import { ClipboardList } from "lucide-react";
import type { FormRecord } from "@/types";
import { fmtDate, fmtDateTime } from "@/lib/utils";
import { CollapsibleCard } from "./CollapsibleCard";

const yn = (v: boolean | null) => (v == null ? "not answered" : v ? "Yes" : "No");
const t = (v: string | number | null) => (v == null || v === "" ? "not answered" : String(v));

export function FormAnswers({ rec }: { rec: FormRecord }) {
  const { patient: p, body: b, eating: e, activity: a } = rec.form;
  const pr = e.protein_per_week;
  const sections: [string, [string, string][]][] = [
    ["1. Patient", [
      ["Filled in by", p.filled_in_by == null ? "not answered"
        : { patient: "The patient", family: "A family member", staff: "Clinic staff" }[p.filled_in_by]],
      ["Full name", t(p.full_name)], ["Date of birth", fmtDate(p.date_of_birth)], ["Patient file", t(p.patient_file)],
      ["Lives with", t(p.lives_with)], ["Date of visit", fmtDate(p.visit_date)],
    ]],
    ["2. Body", [
      ["Height", b.height_cm == null ? "not answered" : `${b.height_cm} cm`],
      ["Weight today", b.weight_kg == null ? "not answered" : `${b.weight_kg} kg`],
      ["Weight 6 months ago", b.weight_6m_ago_kg == null ? "not answered" : `${b.weight_6m_ago_kg} kg`],
      ["Unplanned weight loss", yn(b.unplanned_weight_loss)],
    ]],
    ["3. Eating", [
      ["Meals per day", t(e.meals_per_day)],
      ["Appetite", e.appetite == null ? "not answered" : e.appetite === "less" ? "Less than before" : "Normal"],
      ["Protein foods / week", `eggs ${t(pr.eggs)}, meat ${t(pr.meat)}, fish ${t(pr.fish)}, lentils/beans ${t(pr.legumes)}`],
      ["Dairy per day", `${t(e.dairy_per_day)}${e.dairy_details ? ` (${e.dairy_details})` : ""}`],
      ["Water per day", e.water_glasses_per_day == null ? "not answered" : `${e.water_glasses_per_day} glasses`],
      ["Problems chewing", `${yn(e.chewing_problems)}${e.chewing_details ? `: “${e.chewing_details}”` : ""}`],
      ["Supplements", t(e.supplements)],
    ]],
    ["4. Activity and health", [
      ["Walking", t(a.walking)],
      ["Fall in last 6 months", `${yn(a.fall_last_6m)}${a.fall_count ? ` (${a.fall_count}×)` : ""}`],
      ["Uses smart insole", yn(a.uses_smart_insole)], ["Medicines", t(a.medicines)],
      ["Time outside in daylight", t(a.daylight)],
    ]],
  ];
  return (
    <CollapsibleCard title="Form answers" icon={<ClipboardList className="size-5" />}
      summary={`Patient form, sections 1–4 · last saved ${fmtDateTime(rec.updated_at)}`}>
      <div className="grid gap-6 md:grid-cols-2">
        {sections.map(([title, rows]) => (
          <section key={title}>
            <h3 className="mb-2 text-sm font-semibold">{title}</h3>
            <dl className="grid grid-cols-[10rem_minmax(0,1fr)] gap-x-3 gap-y-1.5 text-sm">
              {rows.map(([k, v]) => (
                <div key={k} className="contents">
                  <dt className="text-muted-foreground">{k}</dt>
                  <dd className={v === "not answered" ? "italic text-muted-foreground" : ""}>{v}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
    </CollapsibleCard>
  );
}
