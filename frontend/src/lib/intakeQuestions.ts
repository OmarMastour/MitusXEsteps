// The intake questions as data: one list drives both layouts (classic single page and
// comfortable one-section-per-screen). `label` keeps the paper wording; `plain` is the
// friendlier wording used in comfortable mode; `help` is plain-language helper text.
// No new clinical questions: only "Who is filling in this form?" was added (not clinical).
import type { Path } from "react-hook-form";
import type { IntakeValues } from "./schema";

export type Kind = "text" | "textarea" | "number" | "date" | "yesno" | "choice" | "stepper" | "computed";

export interface Question {
  name: Path<IntakeValues> | `computed.${"age" | "bmi" | "change"}`;
  kind: Kind;
  label: string;
  plain?: string;
  help?: string;
  required?: boolean;
  options?: [string, string][];
  unit?: string;
  min?: number;
  max?: number;
  step?: number;
  placeholder?: string;
  icon?: "egg" | "meat" | "fish" | "bean";
  showIf?: (v: Partial<IntakeValues>) => boolean;
  /** Comfortable mode only: start a new screen at this question. */
  breakBefore?: { title: string; intro: string };
  span?: string; // grid span in the classic layout
}

export interface Section {
  id: string;
  n: number;
  title: string;      // paper title
  plainTitle: string; // comfortable-mode title
  intro: string;
  questions: Question[];
}

export const SECTIONS: Section[] = [
  {
    id: "patient", n: 1, title: "Patient", plainTitle: "About you",
    intro: "Who you are, so the clinic can find your file.",
    questions: [
      { name: "patient.filled_in_by", kind: "choice", label: "Who is filling in this form?",
        help: "It is fine if someone helps you.",
        options: [["patient", "Me, the patient"], ["family", "A family member"], ["staff", "Clinic staff"]],
        span: "sm:col-span-2 lg:col-span-6" },
      { name: "patient.full_name", kind: "text", label: "Full name", plain: "Your full name", required: true,
        help: "First name and family name.", span: "lg:col-span-4" },
      { name: "patient.patient_file", kind: "text", label: "Patient file", plain: "Your file number", required: true,
        help: "It is on your clinic card, for example ZFC-0417. Ask at reception if you don't know it.", span: "lg:col-span-2" },
      { name: "patient.date_of_birth", kind: "date", label: "Date of birth", plain: "Your date of birth", required: true,
        help: "Day, month, year. For example 14 03 1955.", span: "lg:col-span-3" },
      { name: "computed.age", kind: "computed", label: "Age at visit (calculated)", plain: "Your age on the day of the visit", span: "lg:col-span-3" },
      { name: "patient.visit_date", kind: "date", label: "Date of visit", plain: "Date of your visit", required: true,
        help: "Usually today's date.", span: "lg:col-span-3" },
      { name: "patient.lives_with", kind: "text", label: "Lives with", plain: "Who do you live with?",
        help: "For example: alone, my wife, my daughter.", span: "lg:col-span-3" },
    ],
  },
  {
    id: "body", n: 2, title: "Body", plainTitle: "Your body",
    intro: "Your height and weight. If you are not sure, a good guess is fine.",
    questions: [
      { name: "body.height_cm", kind: "number", label: "Height (cm)", plain: "Your height", unit: "cm",
        help: "In centimetres, for example 172.", min: 100, max: 230, step: 0.1, span: "lg:col-span-2" },
      { name: "body.weight_kg", kind: "number", label: "Weight today (kg)", plain: "Your weight today", unit: "kg",
        help: "In kilograms, for example 68.", min: 25, max: 300, step: 0.1, span: "lg:col-span-2" },
      { name: "body.weight_6m_ago_kg", kind: "number", label: "Weight 6 months ago (kg)", plain: "Your weight 6 months ago", unit: "kg",
        help: "What you remember weighing about 6 months ago.", min: 25, max: 300, step: 0.1, span: "lg:col-span-2" },
      { name: "computed.bmi", kind: "computed", label: "BMI, kg/m² (calculated)", plain: "Weight for your height (a number the clinic uses)", span: "lg:col-span-2" },
      { name: "computed.change", kind: "computed", label: "Weight change, 6 months (calculated)", plain: "How much your weight changed in 6 months", span: "lg:col-span-2" },
      { name: "body.unplanned_weight_loss", kind: "yesno", label: "Weight loss you did not plan?",
        plain: "Have you lost weight without trying to?", help: "Did you lose weight without trying to, for example without a diet?",
        span: "lg:col-span-2" },
    ],
  },
  {
    id: "eating", n: 3, title: "Eating", plainTitle: "What you eat",
    intro: "Think of a usual week. A rough answer is fine.",
    questions: [
      { name: "eating.meals_per_day", kind: "stepper", label: "Meals per day", plain: "Meals a day",
        help: "Proper meals, not snacks.", min: 0, max: 10, span: "lg:col-span-2" },
      { name: "eating.appetite", kind: "choice", label: "Appetite", plain: "Your appetite",
        help: "Compared with before: are you as hungry as usual?",
        options: [["normal", "Normal"], ["less", "Less than before"]], span: "lg:col-span-4" },
      { name: "eating.protein_per_week.eggs", kind: "stepper", label: "Eggs", icon: "egg", min: 0, max: 70,
        help: "Times a week you eat eggs.", span: "lg:col-span-3" },
      { name: "eating.protein_per_week.meat", kind: "stepper", label: "Meat", icon: "meat", min: 0, max: 70,
        help: "Times a week: chicken, beef, lamb…", span: "lg:col-span-3" },
      { name: "eating.protein_per_week.fish", kind: "stepper", label: "Fish", icon: "fish", min: 0, max: 70,
        help: "Times a week, including tinned fish.", span: "lg:col-span-3" },
      { name: "eating.protein_per_week.legumes", kind: "stepper", label: "Lentils / beans", icon: "bean", min: 0, max: 70,
        help: "Times a week: lentils, chickpeas, beans.", span: "lg:col-span-3" },
      { name: "eating.dairy_per_day", kind: "stepper", label: "Dairy per day (portions)", plain: "Dairy a day",
        breakBefore: { title: "Drinks, dairy and chewing", intro: "Still about a usual day." },
        help: "A yogurt, a glass of milk or a piece of cheese each count as one.", min: 0, max: 20, span: "lg:col-span-2" },
      { name: "eating.dairy_details", kind: "text", label: "Which dairy?", help: "For example yogurt, milk, cheese.",
        span: "lg:col-span-2" },
      { name: "eating.water_glasses_per_day", kind: "stepper", label: "Water per day (glasses)", plain: "Glasses of water a day",
        help: "Count glasses of water, tea or other drinks.", min: 0, max: 40, span: "lg:col-span-2" },
      { name: "eating.chewing_problems", kind: "yesno", label: "Problems chewing?", plain: "Any problems chewing?",
        help: "For example sore teeth or dentures that hurt.", span: "lg:col-span-2" },
      { name: "eating.chewing_details", kind: "text", label: "What is the problem?", help: "In your own words.",
        showIf: (v) => v.eating?.chewing_problems === true, span: "lg:col-span-4" },
      { name: "eating.supplements", kind: "text", label: "Supplements", plain: "Vitamins or supplements",
        help: "Vitamin pills, drinks or powders. Write “none” if you take none.", span: "sm:col-span-2 lg:col-span-6" },
    ],
  },
  {
    id: "activity", n: 4, title: "Activity and health", plainTitle: "Moving about and health",
    intro: "How you get about, and your medicines.",
    questions: [
      { name: "activity.walking", kind: "textarea", label: "Walking", plain: "How much do you walk?",
        help: "Any change lately? In your own words.", span: "sm:col-span-2 lg:col-span-6" },
      { name: "activity.fall_last_6m", kind: "yesno", label: "Fall in the last 6 months?", plain: "Have you fallen in the last 6 months?",
        help: "Any fall, even a small one.", span: "lg:col-span-2" },
      { name: "activity.fall_count", kind: "stepper", label: "How many falls?", min: 0, max: 50,
        showIf: (v) => v.activity?.fall_last_6m === true, span: "lg:col-span-2" },
      { name: "activity.uses_smart_insole", kind: "yesno", label: "Uses a smart insole?",
        plain: "Do you wear the smart insole?", help: "The insole the clinic gave you to count your steps.", span: "lg:col-span-2" },
      { name: "activity.medicines", kind: "textarea", label: "Medicines", plain: "Your medicines",
        help: "What they are for is enough, for example “for blood pressure”.", span: "sm:col-span-2 lg:col-span-6" },
      { name: "activity.daylight", kind: "choice", label: "Time outside in daylight", plain: "How often do you go outside in daylight?",
        help: "Walking, sitting outside, shopping…",
        options: [["daily", "Every day"], ["sometimes", "Sometimes"], ["rarely", "Rarely"]], span: "sm:col-span-2 lg:col-span-6" },
    ],
  },
];

export interface Screen { sectionIndex: number; title: string; intro: string; questions: Question[] }

/** Comfortable mode: one screen per section, split further where a question has `breakBefore`. */
export const SCREENS: Screen[] = SECTIONS.flatMap((s, sectionIndex) => {
  const screens: Screen[] = [{ sectionIndex, title: s.plainTitle, intro: s.intro, questions: [] }];
  for (const q of s.questions) {
    if (q.breakBefore) screens.push({ sectionIndex, title: q.breakBefore.title, intro: q.breakBefore.intro, questions: [] });
    screens[screens.length - 1].questions.push(q);
  }
  return screens;
});

/** Form field names of a screen (computed fields excluded), for per-step validation. */
export const fieldNames = (s: { questions: Question[] }) =>
  s.questions.filter((q) => q.kind !== "computed").map((q) => q.name as Path<IntakeValues>);
