// Client-side validation for the intake form. Ranges mirror backend/models.py
// (the API validates again; this just gives instant feedback).
import { z } from "zod";
import { todayIso } from "./utils";

const num = (min: number, max: number, unit: string, int = false) =>
  z
    .number({ invalid_type_error: "Enter a number" })
    .min(min, `Must be between ${min} and ${max} ${unit}`)
    .max(max, `Must be between ${min} and ${max} ${unit}`)
    .refine((v) => !int || Number.isInteger(v), "Whole numbers only")
    .nullable();

const text = (max: number) => z.string().max(max, `At most ${max} characters`).nullable();

const pastDate = (what: string) =>
  z
    .string({ required_error: `${what} is required`, invalid_type_error: `${what} is required` })
    .min(1, `${what} is required`)
    .refine((v) => v <= todayIso(), `${what} cannot be in the future`);

const perWeek = num(0, 70, "per week", true);

export const intakeSchema = z
  .object({
    patient: z.object({
      full_name: z.string({ invalid_type_error: "Full name is required" }).trim().min(2, "Full name is required").max(120),
      date_of_birth: pastDate("Date of birth").refine((v) => v >= "1900-01-01", "Date of birth before 1900 is not plausible"),
      patient_file: z.string({ invalid_type_error: "Patient file is required" }).trim().min(1, "Patient file is required").max(40),
      lives_with: text(200),
      visit_date: pastDate("Date of visit"),
    }),
    body: z.object({
      height_cm: num(100, 230, "cm"),
      weight_kg: num(25, 300, "kg"),
      weight_6m_ago_kg: num(25, 300, "kg"),
      unplanned_weight_loss: z.boolean().nullable(),
    }),
    eating: z.object({
      meals_per_day: num(0, 10, "meals", true),
      appetite: z.enum(["normal", "less"]).nullable(),
      protein_per_week: z.object({ eggs: perWeek, meat: perWeek, fish: perWeek, legumes: perWeek }),
      dairy_per_day: num(0, 20, "portions"),
      dairy_details: text(200),
      water_glasses_per_day: num(0, 40, "glasses", true),
      chewing_problems: z.boolean().nullable(),
      chewing_details: text(300),
      supplements: text(300),
    }),
    activity: z.object({
      walking: text(300),
      fall_last_6m: z.boolean().nullable(),
      fall_count: num(0, 50, "falls", true),
      uses_smart_insole: z.boolean().nullable(),
      medicines: text(500),
      daylight: z.enum(["daily", "sometimes", "rarely"]).nullable(),
    }),
  })
  .superRefine((f, ctx) => {
    if (f.patient.date_of_birth && f.patient.visit_date && f.patient.date_of_birth >= f.patient.visit_date) {
      ctx.addIssue({ code: "custom", path: ["patient", "date_of_birth"], message: "Must be before the date of visit" });
    }
    if (f.activity.fall_last_6m === true && f.activity.fall_count === 0) {
      ctx.addIssue({ code: "custom", path: ["activity", "fall_count"], message: "A fall was reported: at least 1" });
    }
  });

export type IntakeValues = z.infer<typeof intakeSchema>;

/** Read-only derived values shown while typing. Same arithmetic as backend computed_fields(); no thresholds. */
export function derive(v: {
  dob?: string | null; visit?: string | null; height?: number | null; weight?: number | null; before?: number | null;
}) {
  let age: number | null = null;
  if (v.dob && /^\d{4}-\d{2}-\d{2}$/.test(v.dob)) {
    const ref = v.visit && /^\d{4}-\d{2}-\d{2}$/.test(v.visit) ? v.visit : todayIso();
    const [y1, m1, d1] = v.dob.split("-").map(Number);
    const [y2, m2, d2] = ref.split("-").map(Number);
    age = y2 - y1 - (m2 < m1 || (m2 === m1 && d2 < d1) ? 1 : 0);
  }
  const ok = (n?: number | null): n is number => typeof n === "number" && Number.isFinite(n) && n > 0;
  const bmi = ok(v.weight) && ok(v.height) ? Math.round((v.weight / (v.height / 100) ** 2) * 10) / 10 : null;
  const change = ok(v.weight) && ok(v.before) ? Math.round(((v.weight - v.before) / v.before) * 1000) / 10 : null;
  return { age, bmi, change };
}
