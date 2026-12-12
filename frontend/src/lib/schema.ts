// Client-side validation for the intake form. Ranges mirror backend/models.py
// (the API validates again; this gives instant feedback). Messages are written in plain words.
import { z } from "zod";
import { todayIso } from "./utils";

const num = (min: number, max: number, what: string, int = false) =>
  z
    .number({ invalid_type_error: `Please write a number, for example ${Math.round((min + max) / 4)}` })
    .min(min, `Please check: ${what} is usually between ${min} and ${max}`)
    .max(max, `Please check: ${what} is usually between ${min} and ${max}`)
    .refine((v) => !int || Number.isInteger(v), "Please write a whole number")
    .nullable();

const text = (max: number) => z.string().max(max, `Please keep this under ${max} characters`).nullable();

/** Dates come from <DateParts>: ISO "YYYY-MM-DD", null when empty, or "!…" when typed but impossible. */
const pastDate = (what: string) =>
  z
    .string({ required_error: `Please write ${what}`, invalid_type_error: `Please write ${what}` })
    .min(1, `Please write ${what}`)
    .refine((v) => !v.startsWith("!"), "This date does not exist. Please check the day, month and year (for example 14 03 1955).")
    .refine((v) => v.startsWith("!") || v <= todayIso(), "This date is in the future. Please check the year.");

const perWeek = num(0, 70, "the number per week", true);

export const intakeSchema = z
  .object({
    patient: z.object({
      filled_in_by: z.enum(["patient", "family", "staff"]).nullable(),
      full_name: z.string({ invalid_type_error: "Please write your full name" }).trim().min(2, "Please write your full name").max(120),
      date_of_birth: pastDate("your date of birth").refine((v) => v.startsWith("!") || v >= "1900-01-01", "Please check the year of birth"),
      patient_file: z.string({ invalid_type_error: "Please write your file number (it is on your clinic card)" })
        .trim().min(1, "Please write your file number (it is on your clinic card)").max(40),
      lives_with: text(200),
      visit_date: pastDate("the date of the visit"),
    }),
    body: z.object({
      height_cm: num(100, 230, "height in cm"),
      weight_kg: num(25, 300, "weight in kg"),
      weight_6m_ago_kg: num(25, 300, "weight in kg"),
      unplanned_weight_loss: z.boolean().nullable(),
    }),
    eating: z.object({
      meals_per_day: num(0, 10, "the number of meals", true),
      appetite: z.enum(["normal", "less"]).nullable(),
      protein_per_week: z.object({ eggs: perWeek, meat: perWeek, fish: perWeek, legumes: perWeek }),
      dairy_per_day: num(0, 20, "the number of portions"),
      dairy_details: text(200),
      water_glasses_per_day: num(0, 40, "the number of glasses", true),
      chewing_problems: z.boolean().nullable(),
      chewing_details: text(300),
      supplements: text(300),
    }),
    activity: z.object({
      walking: text(300),
      fall_last_6m: z.boolean().nullable(),
      fall_count: num(0, 50, "the number of falls", true),
      uses_smart_insole: z.boolean().nullable(),
      medicines: text(500),
      daylight: z.enum(["daily", "sometimes", "rarely"]).nullable(),
    }),
  })
  .superRefine((f, ctx) => {
    const { date_of_birth: dob, visit_date: visit } = f.patient;
    if (dob && visit && !dob.startsWith("!") && !visit.startsWith("!") && dob >= visit) {
      ctx.addIssue({ code: "custom", path: ["patient", "date_of_birth"], message: "The date of birth must be before the date of the visit" });
    }
    if (f.activity.fall_last_6m === true && f.activity.fall_count === 0) {
      ctx.addIssue({ code: "custom", path: ["activity", "fall_count"], message: "You said you had a fall: how many times? (at least 1)" });
    }
  });

export type IntakeValues = z.infer<typeof intakeSchema>;

const isIso = (v?: string | null): v is string => !!v && /^\d{4}-\d{2}-\d{2}$/.test(v);

/** Read-only derived values shown while typing. Same arithmetic as backend computed_fields(); no thresholds. */
export function derive(v: {
  dob?: string | null; visit?: string | null; height?: number | null; weight?: number | null; before?: number | null;
}) {
  let age: number | null = null;
  if (isIso(v.dob)) {
    const ref = isIso(v.visit) ? v.visit : todayIso();
    const [y1, m1, d1] = v.dob.split("-").map(Number);
    const [y2, m2, d2] = ref.split("-").map(Number);
    age = y2 - y1 - (m2 < m1 || (m2 === m1 && d2 < d1) ? 1 : 0);
  }
  const ok = (n?: number | null): n is number => typeof n === "number" && Number.isFinite(n) && n > 0;
  const bmi = ok(v.weight) && ok(v.height) ? Math.round((v.weight / (v.height / 100) ** 2) * 10) / 10 : null;
  const change = ok(v.weight) && ok(v.before) ? Math.round(((v.weight - v.before) / v.before) * 1000) / 10 : null;
  return { age, bmi, change };
}
