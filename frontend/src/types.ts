// Mirrors backend/models.py and the JSON returned by backend/main.py.

export type YesNo = boolean | null;

export interface IntakeForm {
  patient: {
    filled_in_by: "patient" | "family" | "staff" | null;
    full_name: string | null;
    date_of_birth: string | null; // ISO date
    patient_file: string | null;
    lives_with: string | null;
    visit_date: string | null;
  };
  body: {
    height_cm: number | null;
    weight_kg: number | null;
    weight_6m_ago_kg: number | null;
    unplanned_weight_loss: YesNo;
  };
  eating: {
    meals_per_day: number | null;
    appetite: "normal" | "less" | null;
    protein_per_week: { eggs: number | null; meat: number | null; fish: number | null; legumes: number | null };
    dairy_per_day: number | null;
    dairy_details: string | null;
    water_glasses_per_day: number | null;
    chewing_problems: YesNo;
    chewing_details: string | null;
    supplements: string | null;
  };
  activity: {
    walking: string | null;
    fall_last_6m: YesNo;
    fall_count: number | null;
    uses_smart_insole: YesNo;
    medicines: string | null;
    daylight: "daily" | "sometimes" | "rarely" | null;
  };
}

export interface DietitianSection {
  notes: string | null;
  dietitian_name: string | null;
  signed_off: boolean;
  signed_off_at: string | null;
}

export interface Computed {
  age: number | null;
  bmi: number | null;
  weight_change_pct_6m: number | null;
}

export interface FormRecord {
  patient_id: string;
  form: IntakeForm;
  dietitian: DietitianSection;
  computed: Computed;
  updated_at: string | null;
}

export type FlagLevel = "review" | "strong" | "insufficient_data";

export interface Flag {
  rule_id: string;
  level: FlagLevel;
  reason: string;
  evidence: Record<string, unknown>;
  source: string;
}

export interface Decision {
  id: number;
  flag_id: string;
  rule_id: string;
  action: "accept" | "dismiss";
  note: string;
  dietitian_name: string;
  decided_at: string;
}

export interface RuleResult {
  id: string;
  rule_id: string;
  title: string;
  status: "fired" | "insufficient_data" | "not_fired";
  flag: Flag | null;
  decisions: Decision[];
}

export interface InsoleDay {
  date: string;
  status: "valid" | "short_wear" | "not_worn";
  worn_h: number | null;
  steps: number | null;
  gait_speed_m_s: number | null;
  steps_median_7d: number | null;
  raw_steps: number | null;
  raw_gait_speed_m_s: number | null;
  walking_min: number | null;
  avg_step_length_cm: number | null;
  event: string | null;
}

interface Period {
  start: string | null;
  end: string | null;
  valid_days: number;
  median_steps: number | null;
  median_gait_m_s: number | null;
}

export interface InsoleSummary {
  valid_days: number;
  total_days: number;
  first_date: string;
  last_date: string;
  baseline: Period;
  window: Period & { mode: "calendar" | "last_valid"; calendar_days: number; excluded: { date: string; status: string }[] };
  steps_change_pct: number | null;
  gait_change_m_s: number | null;
  not_worn_days: string[];
  short_wear_days: string[];
  events: { date: string; event: string }[];
}

export interface InsoleResponse {
  series: InsoleDay[];
  summary: InsoleSummary | null;
  thresholds?: {
    gait_speed_m_s: number;
    gait_drop_m_s: number;
    gait_personal_line_m_s: number | null;
    steps_drop_pct: number;
    min_wear_hours: number;
  };
}

export interface DnaResult {
  gene: string;
  rsid: string;
  genotype: string;
  claim: string;
  recommendation: string;
  evidence_level: string;
}

export interface DnaReport {
  report: {
    vendor: string;
    customer_name_on_report: string;
    sample_received: string;
    report_date: string;
    vendor_disclaimer: string;
    results: DnaResult[];
  };
  consent_to_share: boolean | null;
  received_at: string;
  label: string;
  used_in_rules: false;
  guidance: { one_liner: string; if_patient_asks: string; clinical_reasons_instead: string[] };
}

/** Non-clinical profile. Synthetic personas are fictional; Hedi's holds only facts from the inputs. */
export interface Profile {
  sex: "F" | "M" | null;
  sex_source?: string;
  background: string | null;
  living: string | null;
  story: string | null;
  habits: string[];
  mobility: string | null;
  medicines: string[];
  goals: string | null;
  worries: string | null;
  synthetic: boolean;
  label: string | null;
}

export interface RosterEntry {
  id: string;
  full_name: string;
  file: string;
  age: number | null;
  sex: "F" | "M" | null;
  visit_date: string | null;
  last_data_date: string | null;
  story: string | null;
  chips: string[];
  synthetic: boolean;
  label: string | null;
  signed_off: boolean;
  flags: { rule_id: string; title: string; level: FlagLevel; decided: boolean }[];
  severity: number[];
  steps_series: { date: string; steps: number | null }[];
  falls: string[];
}
