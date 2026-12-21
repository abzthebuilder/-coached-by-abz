import { describe, expect, it } from "vitest";
import { ageFrom, bmr, cmToFtIn, defaultPhase, fmtHeight, ftInToCm, goalTarget, maintenance, maintenanceFromLogs, readBodyAnswers, referenceWeight, suggestActivity } from "@/lib/energy";
import { addDays } from "@/lib/dates";

describe("bmr and maintenance", () => {
  it("uses Mifflin-St Jeor without a body-fat %", () => {
    expect(bmr({ sex: "MALE", age: 30, heightCm: 180, weightKg: 80 })).toEqual({ kcal: 1780, formula: "Mifflin-St Jeor" });
    expect(bmr({ sex: "FEMALE", age: 30, heightCm: 165, weightKg: 65 }).kcal).toBe(1370);
  });
  it("uses lean mass (Katch-McArdle) with a body-fat %", () => {
    expect(bmr({ sex: "MALE", age: 30, heightCm: 180, weightKg: 80, bodyFatPct: 20 })).toEqual({ kcal: 1752, formula: "Katch-McArdle" });
  });
  it("multiplies by the activity factor and rounds to 10", () => {
    expect(maintenance({ sex: "MALE", age: 30, heightCm: 180, weightKg: 80 }, "MODERATE")).toBe(2760);
    expect(maintenance({ sex: "FEMALE", age: 30, heightCm: 165, weightKg: 65 }, "SEDENTARY")).toBe(1640);
  });
});

describe("suggestActivity", () => {
  it("goes from steps, matching the level descriptions, never Extremely active", () => {
    expect(suggestActivity(null, 3)).toBeNull();
    expect(suggestActivity(4000, 0)).toBe("SEDENTARY");
    expect(suggestActivity(4000, 2)).toBe("LIGHT"); // desk job but training: lightly active
    expect(suggestActivity(6000, 3)).toBe("LIGHT");
    expect(suggestActivity(9500, 4)).toBe("MODERATE"); // 4 sessions is already part of "moderately active"
    expect(suggestActivity(8000, 6)).toBe("VERY_ACTIVE"); // training most days
    expect(suggestActivity(12000, 0)).toBe("VERY_ACTIVE");
    expect(suggestActivity(12000, 7)).toBe("VERY_ACTIVE");
  });
});

describe("goalTarget", () => {
  it("works out the deficit and weekly change", () => {
    const r = goalTarget(2760, -15, 80, 1780, "MALE");
    expect(r.kcal).toBe(2350);
    expect(r.perDay).toBe(-410);
    expect(r.kgPerWeek).toBeCloseTo(-0.373, 3);
    expect(r.pctBodyPerWeek).toBeCloseTo(-0.466, 3);
    expect(r.warnings).toEqual([]);
  });
  it("maintain is the same number", () => {
    expect(goalTarget(2500, 0, 70, 1600, "FEMALE")).toMatchObject({ kcal: 2500, perDay: 0, kgPerWeek: 0, warnings: [] });
  });
  it("warns about fast loss, going under BMR and very low calories", () => {
    expect(goalTarget(3000, -25, 60, 1500, "MALE").warnings).toEqual([expect.stringContaining("1% of body weight")]);
    expect(goalTarget(1800, -25, 60, 1400, "FEMALE").warnings).toEqual([expect.stringContaining("resting burn")]);
    const low = goalTarget(1500, -25, 55, 1250, "FEMALE");
    expect(low.kcal).toBe(1130);
    expect(low.warnings).toHaveLength(2);
    expect(low.warnings[1]).toContain("Under 1,200 kcal");
  });
  it("warns about a fast bulk", () => {
    const r = goalTarget(2500, 15, 60, 1600, "MALE");
    expect(r.kcal).toBe(2880);
    expect(r.warnings).toEqual([expect.stringContaining("0.5% of body weight")]);
    expect(goalTarget(2500, 5, 80, 1700, "MALE").warnings).toEqual([]);
  });
  it("starts from the client's goal", () => {
    expect(defaultPhase("FAT_LOSS")).toEqual({ phase: "CUT", pct: -15 });
    expect(defaultPhase("MUSCLE_GAIN")).toEqual({ phase: "BULK", pct: 5 });
    expect(defaultPhase("RECOMP")).toEqual({ phase: "MAINTAIN", pct: 0 });
  });
});

describe("referenceWeight", () => {
  it("uses full weight for most people", () => {
    expect(referenceWeight(80, 180, null)).toEqual({ kg: 80, why: null });
    expect(referenceWeight(80, 180, 15)).toEqual({ kg: 80, why: null });
  });
  it("caps at a BMI of 30 without a body-fat %", () => {
    expect(referenceWeight(130, 175, null)).toMatchObject({ kg: 92 });
  });
  it("uses lean mass at 20% body fat when body fat is high", () => {
    expect(referenceWeight(100, 175, 35)).toMatchObject({ kg: 81 });
  });
});

describe("maintenanceFromLogs", () => {
  const today = "2026-12-20";
  const days = (n: number, f: (i: number) => { calories: number | null; weightKg: number | null }) =>
    Array.from({ length: n }, (_, i) => ({ day: addDays(today, -n + i), ...f(i) }));

  it("corrects average intake for the weight trend", () => {
    // 2,500 kcal a day while losing 0.04 kg a day → burning about 2,500 + 0.04 × 7,700 = 2,808.
    const pts = [...days(28, (i) => ({ calories: 2500, weightKg: 80 - 0.04 * i })), { day: today, calories: 9999, weightKg: 50 }];
    const r = maintenanceFromLogs(pts, today);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.kcal).toBe(2810);
    expect(r.avgIntake).toBe(2500);
    expect(r.kgPerWeek).toBeCloseTo(-0.28, 5);
    expect(r).toMatchObject({ calorieDays: 28, weighIns: 28, solid: true, fromDay: "2026-11-22", toDay: "2026-12-19" });
  });
  it("needs enough logging", () => {
    const r = maintenanceFromLogs(days(28, (i) => ({ calories: i < 10 ? 2200 : null, weightKg: 80 })), today);
    expect(r).toMatchObject({ ok: false, calorieDays: 10, weighIns: 28 });
    const few = maintenanceFromLogs(days(28, (i) => ({ calories: 2200, weightKg: i % 7 === 0 ? 80 : null })), today);
    expect(few).toMatchObject({ ok: false, weighIns: 4 });
  });
  it("is flagged as rough with the minimum data", () => {
    const r = maintenanceFromLogs(days(28, (i) => ({ calories: i % 2 ? 2400 : null, weightKg: i % 4 === 0 ? 75 : null })), today);
    expect(r).toMatchObject({ ok: true, kcal: 2400, calorieDays: 14, weighIns: 7, solid: false });
  });
  it("rejects numbers that can't be right", () => {
    expect(maintenanceFromLogs(days(28, (i) => ({ calories: 500, weightKg: 80 - 0.04 * i })), today).ok).toBe(false);
  });
});

describe("height and age from the application form", () => {
  const read = (v: Record<string, string>) => readBodyAnswers((n) => v[n] ?? "");
  it("converts feet and inches both ways", () => {
    expect(ftInToCm(5, 10)).toBe(177.8);
    expect(ftInToCm(6, 0)).toBe(182.9);
    expect(cmToFtIn(177.8)).toEqual({ ft: 5, inches: 10 });
    expect(cmToFtIn(183)).toEqual({ ft: 6, inches: 0 });
    expect(fmtHeight(167.6)).toBe("168 cm (5 ft 6 in)");
    expect(ageFrom(1992, "2026-12-21")).toBe(34);
  });
  it("accepts cm or feet and inches", () => {
    expect(read({ age: "29", sex: "FEMALE", heightCm: "168" })).toEqual({ ok: true, sex: "FEMALE", age: 29, heightCm: 168 });
    expect(read({ age: "40", sex: "MALE", heightFt: "5", heightIn: "11" })).toEqual({ ok: true, sex: "MALE", age: 40, heightCm: 180.3 });
    expect(read({ age: "40", sex: "MALE", heightFt: "6" })).toMatchObject({ ok: true, heightCm: 182.9 });
  });
  it("says what's wrong, in the order the form asks", () => {
    expect(read({})).toEqual({ ok: false, message: "Enter your age in years." });
    expect(read({ age: "16", sex: "MALE", heightCm: "170" })).toEqual({ ok: false, message: "Coaching is for people aged 18 and over." });
    expect(read({ age: "30.5", sex: "MALE", heightCm: "170" })).toMatchObject({ ok: false, message: "Enter your age in years." });
    expect(read({ age: "130", sex: "MALE", heightCm: "170" })).toMatchObject({ ok: false, message: "Check your age." });
    expect(read({ age: "30", sex: "OTHER", heightCm: "170" })).toMatchObject({ ok: false, message: "Choose male or female." });
    expect(read({ age: "30", sex: "MALE" })).toMatchObject({ ok: false, message: "Enter your height." });
    expect(read({ age: "30", sex: "MALE", heightCm: "17" })).toMatchObject({ ok: false, message: "Check your height." });
    expect(read({ age: "30", sex: "MALE", heightFt: "5", heightIn: "14" })).toMatchObject({ ok: false, message: "Inches should be 0 to 11." });
    expect(read({ age: "30", sex: "MALE", heightFt: "9", heightIn: "0" })).toMatchObject({ ok: false, message: "Check your height." });
  });
});
