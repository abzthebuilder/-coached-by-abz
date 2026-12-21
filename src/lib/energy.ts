// Maintenance calories, activity, deficits and surpluses. Pure functions, shared by the coach's
// calculator and the unit tests.
import { addDays, diffDays } from "./dates";

/** Roughly how many kcal are in 1 kg of body weight lost or gained. */
export const KCAL_PER_KG = 7700;

export type Sex = "MALE" | "FEMALE";
export type ActivityKey = "SEDENTARY" | "LIGHT" | "MODERATE" | "VERY_ACTIVE" | "EXTRA_ACTIVE";

export const ACTIVITY: { key: ActivityKey; factor: number; label: string; detail: string }[] = [
  { key: "SEDENTARY", factor: 1.2, label: "Sedentary", detail: "Desk job, under 5,000 steps a day, little or no training" },
  { key: "LIGHT", factor: 1.375, label: "Lightly active", detail: "5,000-7,500 steps a day, or training 1-3 times a week" },
  { key: "MODERATE", factor: 1.55, label: "Moderately active", detail: "7,500-10,000 steps a day and training 3-5 times a week" },
  { key: "VERY_ACTIVE", factor: 1.725, label: "Very active", detail: "Over 10,000 steps a day and training most days" },
  { key: "EXTRA_ACTIVE", factor: 1.9, label: "Extremely active", detail: "On their feet all day at work (trades, warehouse, nursing) and training hard" },
];

export const activityOf = (key: ActivityKey) => ACTIVITY.find((a) => a.key === key) ?? ACTIVITY[2];

export type Body = { sex: Sex; age: number; heightCm: number; weightKg: number; bodyFatPct?: number | null };

/**
 * Calories burned at rest. With a body-fat % it uses lean mass (Katch-McArdle), which is better for
 * very lean or heavier people; otherwise Mifflin-St Jeor, the most accurate of the standard formulas.
 */
export function bmr({ sex, age, heightCm, weightKg, bodyFatPct }: Body): { kcal: number; formula: "Mifflin-St Jeor" | "Katch-McArdle" } {
  if (bodyFatPct && bodyFatPct > 0 && bodyFatPct < 70) {
    const lean = weightKg * (1 - bodyFatPct / 100);
    return { kcal: Math.round(370 + 21.6 * lean), formula: "Katch-McArdle" };
  }
  const base = 10 * weightKg + 6.25 * heightCm - 5 * age;
  return { kcal: Math.round(base + (sex === "MALE" ? 5 : -161)), formula: "Mifflin-St Jeor" };
}

export const round10 = (n: number) => Math.round(n / 10) * 10;

export function maintenance(body: Body, activity: ActivityKey): number {
  return round10(bmr(body).kcal * activityOf(activity).factor);
}

/**
 * A starting point for the activity level from what they actually do, matching the descriptions above:
 * steps set the level, any planned training lifts "Sedentary" to "Lightly active", and training most days
 * (6+ sessions) adds a level. "Extremely active" is never suggested, since it's about their job, which
 * steps alone don't show. The formula tends to run high, so this leans low.
 */
export function suggestActivity(avgSteps: number | null, sessionsPerWeek: number): ActivityKey | null {
  if (avgSteps === null) return null;
  let level = avgSteps < 5000 ? 0 : avgSteps < 7500 ? 1 : avgSteps < 10000 ? 2 : 3;
  if (level === 0 && sessionsPerWeek >= 1) level = 1;
  if (sessionsPerWeek >= 6) level += 1;
  return ACTIVITY[Math.min(3, level)].key;
}

export type Phase = "CUT" | "MAINTAIN" | "BULK";
export const PACES: Record<Phase, { label: string; pct: number }[]> = {
  CUT: [
    { label: "Gentle", pct: -10 },
    { label: "Steady", pct: -15 },
    { label: "Fast", pct: -20 },
    { label: "Aggressive", pct: -25 },
  ],
  MAINTAIN: [{ label: "Maintain", pct: 0 }],
  BULK: [
    { label: "Lean", pct: 5 },
    { label: "Steady", pct: 10 },
    { label: "Fast", pct: 15 },
  ],
};

/** The phase and pace a client's goal usually starts with. */
export function defaultPhase(goal: string): { phase: Phase; pct: number } {
  if (goal === "FAT_LOSS") return { phase: "CUT", pct: -15 };
  if (goal === "MUSCLE_GAIN") return { phase: "BULK", pct: 5 };
  return { phase: "MAINTAIN", pct: 0 };
}

export type GoalResult = {
  kcal: number;
  perDay: number; // + surplus / - deficit
  kgPerWeek: number;
  pctBodyPerWeek: number;
  warnings: string[];
};

export function goalTarget(maint: number, pct: number, weightKg: number, bmrKcal: number, sex: Sex): GoalResult {
  const kcal = round10(maint * (1 + pct / 100));
  const perDay = kcal - maint;
  const kgPerWeek = (perDay * 7) / KCAL_PER_KG;
  const pctBodyPerWeek = weightKg > 0 ? (kgPerWeek / weightKg) * 100 : 0;
  const warnings: string[] = [];
  if (pctBodyPerWeek < -1) warnings.push("Faster than 1% of body weight a week. Expect more hunger, lower energy and more muscle loss. Best kept short.");
  if (pctBodyPerWeek > 0.5) warnings.push("Faster than 0.5% of body weight a week. More of the gain will be fat. Usually only worth it for beginners or the very lean.");
  if (pct < 0 && kcal < bmrKcal) warnings.push(`Below their resting burn (BMR, ${bmrKcal.toLocaleString("en-GB")} kcal). Watch energy, sleep and training closely.`);
  const floor = sex === "MALE" ? 1500 : 1200;
  if (kcal < floor) warnings.push(`Under ${floor.toLocaleString("en-GB")} kcal. Hard to get enough nutrients; check this is intended.`);
  return { kcal, perDay, kgPerWeek, pctBodyPerWeek, warnings };
}

/**
 * Protein and fat are set per kg of a reference weight. For someone carrying a lot of fat, full body weight
 * overstates what they need, so it uses lean mass (with a body-fat %) or the weight at a BMI of 30.
 */
export function referenceWeight(weightKg: number, heightCm: number, bodyFatPct?: number | null): { kg: number; why: string | null } {
  if (bodyFatPct && bodyFatPct > 25) {
    const kg = Math.round((weightKg * (1 - bodyFatPct / 100)) / 0.8);
    if (kg < weightKg) return { kg, why: `their lean mass at about 20% body fat (${kg} kg)` };
  }
  const m = heightCm / 100;
  const atBmi30 = Math.round(30 * m * m);
  if (!bodyFatPct && heightCm > 0 && weightKg > atBmi30) return { kg: atBmi30, why: `the weight at a BMI of 30 for their height (${atBmi30} kg)` };
  return { kg: Math.round(weightKg), why: null };
}

export type LogEstimate =
  | { ok: true; kcal: number; avgIntake: number; kgPerWeek: number; calorieDays: number; weighIns: number; fromDay: string; toDay: string; solid: boolean }
  | { ok: false; reason: string; calorieDays: number; weighIns: number };

/**
 * Maintenance from what actually happened: average calories eaten, corrected for how weight moved
 * (trend line through their weigh-ins). Uses the last 28 full days. Only as good as their logging.
 */
export function maintenanceFromLogs(points: { day: string; calories: number | null; weightKg: number | null }[], today: string): LogEstimate {
  const toDay = addDays(today, -1);
  const fromDay = addDays(today, -28);
  const win = points.filter((p) => p.day >= fromDay && p.day <= toDay);
  const cals = win.map((p) => p.calories).filter((c): c is number => typeof c === "number" && c > 0);
  const weights = win.filter((p): p is typeof p & { weightKg: number } => typeof p.weightKg === "number");
  const calorieDays = cals.length;
  const weighIns = weights.length;
  const span = weighIns > 1 ? diffDays(weights[weights.length - 1].day, weights[0].day) : 0;
  if (calorieDays < 14 || weighIns < 6 || span < 14) {
    return { ok: false, reason: "Needs at least 14 days of logged calories and 6 weigh-ins over 2 weeks in the last 4 weeks.", calorieDays, weighIns };
  }
  // Least-squares slope of weight over time, in kg per day.
  const xs = weights.map((w) => diffDays(w.day, fromDay));
  const ys = weights.map((w) => w.weightKg);
  const mx = xs.reduce((a, b) => a + b, 0) / weighIns;
  const my = ys.reduce((a, b) => a + b, 0) / weighIns;
  const sxx = xs.reduce((s, x) => s + (x - mx) ** 2, 0);
  const slope = sxx > 0 ? xs.reduce((s, x, i) => s + (x - mx) * (ys[i] - my), 0) / sxx : 0;
  const avgIntake = cals.reduce((a, b) => a + b, 0) / calorieDays;
  const kcal = round10(avgIntake - slope * KCAL_PER_KG);
  if (kcal < 1000 || kcal > 6000) {
    return { ok: false, reason: "Their logs don't add up to a believable number yet. Check calories and weigh-ins are being logged properly.", calorieDays, weighIns };
  }
  return { ok: true, kcal, avgIntake: round10(avgIntake), kgPerWeek: slope * 7, calorieDays, weighIns, fromDay, toDay, solid: calorieDays >= 21 && weighIns >= 10 };
}

// ---------- Height and age, shared by the application form, the server and the coach's screens ----------

export const HEIGHT_CM = { min: 120, max: 230 } as const;
export const AGE = { min: 18, max: 100 } as const;

export function ftInToCm(ft: number, inches: number): number {
  return Math.round((ft * 12 + inches) * 2.54 * 10) / 10;
}

export function cmToFtIn(cm: number): { ft: number; inches: number } {
  const total = Math.round(cm / 2.54);
  return { ft: Math.floor(total / 12), inches: total % 12 };
}

/** "180 cm (5 ft 11 in)". */
export function fmtHeight(cm: number): string {
  const { ft, inches } = cmToFtIn(cm);
  return `${Math.round(cm)} cm (${ft} ft ${inches} in)`;
}

/** Age now from a stored birth year (approximate: we only keep the year). */
export function ageFrom(birthYear: number, today: string): number {
  return Number(today.slice(0, 4)) - birthYear;
}

/**
 * Reads "age", "sex" and height (either "heightCm", or "heightFt" + "heightIn") from the application form.
 * Returns a message for the first problem, so the form and the server say the same thing.
 */
export function readBodyAnswers(get: (name: string) => string): { ok: true; sex: Sex; age: number; heightCm: number } | { ok: false; message: string } {
  // Same order as on the form: age, sex, height.
  const ageRaw = get("age").trim();
  const age = Number(ageRaw);
  if (!ageRaw || !Number.isInteger(age)) return { ok: false, message: "Enter your age in years." };
  if (age < AGE.min) return { ok: false, message: "Coaching is for people aged 18 and over." };
  if (age > AGE.max) return { ok: false, message: "Check your age." };
  const sex = get("sex");
  if (sex !== "MALE" && sex !== "FEMALE") return { ok: false, message: "Choose male or female." };
  const cmRaw = get("heightCm").trim();
  const ftRaw = get("heightFt").trim();
  let heightCm: number;
  if (cmRaw) heightCm = Number(cmRaw);
  else if (ftRaw) {
    const inRaw = get("heightIn").trim();
    const inches = inRaw ? Number(inRaw) : 0;
    if (!Number.isFinite(inches) || inches < 0 || inches >= 12) return { ok: false, message: "Inches should be 0 to 11." };
    heightCm = ftInToCm(Number(ftRaw), inches);
  } else return { ok: false, message: "Enter your height." };
  if (!Number.isFinite(heightCm) || heightCm < HEIGHT_CM.min || heightCm > HEIGHT_CM.max) return { ok: false, message: "Check your height." };
  return { ok: true, sex, age, heightCm: Math.round(heightCm * 10) / 10 };
}
