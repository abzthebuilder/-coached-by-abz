import { describe, expect, it, vi } from "vitest";
import { calculateMacros } from "@/lib/macros";
import { checkInStatus } from "@/lib/checkin-schedule";
import { weekSummary, adherence, targetOn, type DayPoint } from "@/lib/metrics";
import { addDays, startOfWeek } from "@/lib/dates";

describe("macro calculator", () => {
  it("fills remaining calories with carbs", () => {
    const r = calculateMacros({ calories: 2410, proteinG: 185, fatG: 70 });
    // 2410 - 740 - 630 = 1040 kcal → 260 g
    expect(r.carbsG).toBe(260);
    expect(r.errors).toEqual([]);
  });
  it("rejects protein + fat over the calorie target", () => {
    const r = calculateMacros({ calories: 1500, proteinG: 250, fatG: 80 });
    expect(r.errors[0]).toMatch(/over the target/);
    expect(r.carbsG).toBe(0);
  });
});

describe("check-in schedule", () => {
  const s = { frequency: "WEEKLY" as const, weekday: 0, monthDay: 1, startDay: "2026-10-01" };
  it("is overdue when the last Sunday was missed", () => {
    // 2026-11-12 is a Thursday; last Sunday was 8 Nov
    expect(checkInStatus(s, "2026-11-12", "2026-11-01")).toMatchObject({ dueDay: "2026-11-08", state: "overdue" });
  });
  it("rolls forward once submitted (including up to 2 days early)", () => {
    expect(checkInStatus(s, "2026-11-12", "2026-11-06").dueDay).toBe("2026-11-15");
  });
  it("doesn't make a brand-new client overdue", () => {
    expect(checkInStatus({ ...s, startDay: "2026-11-10" }, "2026-11-12", null).dueDay).toBe("2026-11-15");
  });
  it("supports monthly schedules", () => {
    const m = { ...s, frequency: "MONTHLY" as const, monthDay: 1 };
    expect(checkInStatus(m, "2026-11-12", "2026-10-31").dueDay).toBe("2026-12-01");
  });
});

const pt = (day: string, p: Partial<DayPoint> = {}): DayPoint => ({
  day, weightKg: null, calories: null, proteinG: null, carbsG: null, fatG: null, steps: null, workouts: 0,
  target: { calories: 2000, proteinG: 150, carbsG: 200, fatG: 60, stepGoal: 8000 }, ...p,
});

describe("this week so far", () => {
  const today = "2026-11-12"; // Thursday
  const mon = startOfWeek(today);
  it("compares the same weekdays and ignores unlogged days", () => {
    const pts = [
      pt(addDays(mon, -7), { calories: 1800, steps: 5000 }), // last Mon
      pt(addDays(mon, -6), { calories: 2200 }),
      pt(addDays(mon, -4), { calories: 9999 }), // last Thu (included)
      pt(addDays(mon, -3), { calories: 5000 }), // last Fri (excluded)
      pt(mon, { calories: 2100, steps: 9000, workouts: 1 }),
      pt(addDays(mon, 1)), // unlogged → not a zero
      pt(addDays(mon, 3), { calories: 1900, workouts: 1 }),
    ];
    const w = weekSummary(pts, today, 4);
    expect(w.days).toBe(4);
    expect(w.calories.thisWeek).toBe(2000);
    expect(w.calories.lastWeek).toBeCloseTo((1800 + 2200 + 9999) / 3);
    expect(w.steps.thisWeek).toBe(9000);
    expect(w.workouts).toEqual({ done: 2, assigned: 4, lastWeekDone: 0 });
  });
  it("adherence only counts logged days", () => {
    const a = adherence([pt("2026-11-10", { calories: 2050 }), pt("2026-11-11"), pt("2026-11-12", { calories: 2600 })], 3, 3);
    expect(a.caloriesHit).toBe(50);
  });
  it("uses the target in force on each day", () => {
    const rows = [
      { effectiveDay: "2026-10-01", calories: 2500, proteinG: 1, carbsG: 1, fatG: 1, stepGoal: 1 },
      { effectiveDay: "2026-11-01", calories: 2200, proteinG: 1, carbsG: 1, fatG: 1, stepGoal: 1 },
    ];
    expect(targetOn(rows, "2026-10-15")?.calories).toBe(2500);
    expect(targetOn(rows, "2026-11-05")?.calories).toBe(2200);
  });
});

import { shouldRemind } from "@/lib/reminder-rules";

describe("check-in reminders", () => {
  const due = (daysUntil: number) => ({ dueDay: "2026-11-29", daysUntil, state: "upcoming" as const });
  it("reminds the day before, from 9am, once per due date", () => {
    expect(shouldRemind(due(1), 9, null)).toBe(true);
    expect(shouldRemind(due(1), 8, null)).toBe(false); // too early in the morning
    expect(shouldRemind(due(1), 14, "2026-11-29")).toBe(false); // already reminded
    expect(shouldRemind(due(1), 14, "2026-11-22")).toBe(true); // last week's doesn't count
  });
  it("doesn't remind on other days", () => {
    expect(shouldRemind(due(0), 12, null)).toBe(false);
    expect(shouldRemind(due(3), 12, null)).toBe(false);
  });
});

import crypto from "node:crypto";
import webpush from "web-push";

describe("phone notifications", () => {
  it("builds a real encrypted Web Push request with our keys", () => {
    const ecdh = crypto.createECDH("prime256v1");
    ecdh.generateKeys();
    const sub = {
      endpoint: "https://fcm.googleapis.com/fcm/send/abc123",
      keys: { p256dh: ecdh.getPublicKey().toString("base64url"), auth: crypto.randomBytes(16).toString("base64url") },
    };
    const vapid = webpush.generateVAPIDKeys();
    const req = webpush.generateRequestDetails(sub, JSON.stringify({ title: "Test", body: "Hi", url: "/app" }), {
      vapidDetails: { subject: "https://coachedbyabz.com", publicKey: vapid.publicKey, privateKey: vapid.privateKey },
      TTL: 60,
    });
    expect(req.method).toBe("POST");
    expect(String(req.headers.Authorization)).toMatch(/^vapid t=.+, k=/);
    expect(req.headers["Content-Encoding"]).toBe("aes128gcm");
    expect((req.body as Buffer).length).toBeGreaterThan(40);
  });
});

describe("phone notification signing", () => {
  it("uses a clean contact Apple accepts", async () => {
    const { vapidSubject } = await import("@/lib/vapid");
    expect(vapidSubject(undefined, "coach@example.com")).toBe("mailto:coach@example.com");
    expect(vapidSubject("  mailto:hi@example.com \n", "x@example.com")).toBe("mailto:hi@example.com");
    expect(vapidSubject("https://coachedbyabz.com\n", "x@example.com")).toBe("https://coachedbyabz.com");
    expect(vapidSubject("mailto: <hi@example.com>", "x@example.com")).toBe("mailto:x@example.com");
    expect(vapidSubject("https://localhost", "x@example.com")).toBe("mailto:x@example.com");
    expect(vapidSubject("https://coachedbyabz.com/app", "x@example.com")).toBe("mailto:x@example.com");
  });

  it("spots signing keys that don't belong together", async () => {
    const { vapidPairMatches } = await import("@/lib/vapid");
    const webpush = (await import("web-push")).default;
    const a = webpush.generateVAPIDKeys();
    const b = webpush.generateVAPIDKeys();
    expect(vapidPairMatches(a)).toBe(true);
    expect(vapidPairMatches({ publicKey: a.publicKey + "\n", privateKey: ` ${a.privateKey}` })).toBe(true);
    expect(vapidPairMatches({ publicKey: a.publicKey, privateKey: b.privateKey })).toBe(false);
    expect(vapidPairMatches({ publicKey: "junk", privateKey: "junk" })).toBe(false);
  });
});

describe("email settings check", () => {
  it("accepts the usual Railway values, even with stray quotes or spaces", async () => {
    const { emailSetup } = await import("@/lib/email");
    vi.stubEnv("RESEND_API_KEY", " re_abc123 \n");
    vi.stubEnv("EMAIL_FROM", '"Coached by ABZ <coach@coachedbyabz.com>"');
    vi.stubEnv("EMAIL_REPLY_TO", "owner@example.com");
    expect(emailSetup()).toEqual({ on: true, from: "Coached by ABZ <coach@coachedbyabz.com>", replyTo: "owner@example.com", problems: [] });
    vi.unstubAllEnvs();
  });

  it("explains common mistakes", async () => {
    const { emailSetup } = await import("@/lib/email");
    vi.stubEnv("RESEND_API_KEY", "abc");
    vi.stubEnv("EMAIL_FROM", "Coached by ABZ");
    vi.stubEnv("EMAIL_REPLY_TO", "");
    const s = emailSetup();
    expect(s.problems).toHaveLength(2);
    expect(s.problems[0]).toMatch(/start with re_/);
    expect(s.problems[1]).toMatch(/Coached by ABZ <coach@coachedbyabz.com>/);
    vi.stubEnv("RESEND_API_KEY", "");
    vi.stubEnv("EMAIL_FROM", "");
    expect(emailSetup()).toMatchObject({ on: false });
    vi.unstubAllEnvs();
  });
});

describe("application budget vs packages", () => {
  it("says which package a budget fits", async () => {
    const { budgetFit } = await import("@/content/packages");
    expect(budgetFit("0-500")).toEqual({ below: true, label: "Below your prices (from £1,499)" });
    expect(budgetFit("500-1000")).toEqual({ below: true, label: "Below your prices (from £1,499)" });
    expect(budgetFit("1000-2500")).toEqual({ below: false, label: "Fits up to Elite (£2,499)", klarna: "or 3 × £833.00 with Klarna" });
    expect(budgetFit("")).toBeNull();
  });

  it("flags a budget below the programme they picked", async () => {
    const { programFit } = await import("@/content/packages");
    expect(programFit("elite", "0-500")).toEqual({ price: "£2,499 · or 3 × £833.00 with Klarna", warning: "Their budget (£0 – £500) is below Elite." });
    expect(programFit("transformation", "1000-2500")).toEqual({ price: "£1,499 · or 3 × £499.67 with Klarna", warning: undefined });
    // A programme no longer offered (older applications) has no price to compare.
    expect(programFit("foundation", "500-1000")).toBeNull();
    expect(programFit("unsure", "500-1000")).toBeNull();
  });

  it("names programmes no longer offered on older applications", async () => {
    const { programName, programShortName, PROGRAM_CHOICES } = await import("@/content/programs");
    expect(programName("foundation")).toBe("ABZ Foundation (no longer offered)");
    expect(programShortName("transformation")).toBe("Transformation");
    expect(programShortName("")).toBeNull();
    expect(PROGRAM_CHOICES.map((c) => c.key)).toEqual(["transformation", "elite", "unsure"]);
  });

  it("works out Klarna pay-in-3 like your price list", async () => {
    const { payIn3 } = await import("@/content/packages");
    expect([799, 1499, 2499].map(payIn3)).toEqual(["3 × £266.33", "3 × £499.67", "3 × £833.00"]);
  });
});

import { plural } from "@/components/ui";
describe("plural", () => {
  it("never says '1 sets'", () => {
    expect(plural(1, "set")).toBe("1 set");
    expect(plural(3, "set")).toBe("3 sets");
    expect(plural(0, "day")).toBe("0 days");
    expect(plural(2, "person", "people")).toBe("2 people");
  });
});

import { fmtMax } from "@/components/ui";
import { dueLabel, relativeDayInline } from "@/lib/dates";
import { defaultDisplayName } from "@/lib/display-name";
describe("break-ui fixes", () => {
  it("keeps dates capitalised mid-sentence but lowercases today/tomorrow", () => {
    expect(relativeDayInline("2026-12-13", "2026-12-13")).toBe("today");
    expect(relativeDayInline("2026-12-16", "2026-12-13")).toBe("in 3 days");
    expect(relativeDayInline("2026-12-20", "2026-12-13")).toBe("Sun 20 Dec");
  });
  it("marks a one-off task overdue once its day has passed", () => {
    expect(dueLabel("2026-11-23", "2026-12-13")).toEqual({ text: "Overdue · was due 23 Nov", overdue: true });
    expect(dueLabel("2026-12-13", "2026-12-13")).toEqual({ text: "Due today", overdue: false });
    expect(dueLabel("2026-12-24", "2026-12-13")).toEqual({ text: "Due Thu 24 Dec", overdue: false });
  });
  it("drops a trailing .0 but keeps real decimals", () => {
    expect(fmtMax(45)).toBe("45");
    expect(fmtMax(33.3)).toBe("33.3");
    expect(fmtMax(1250)).toBe("1,250");
    expect(fmtMax(null)).toBe("–");
  });
  it("makes a chat name from first name and surname initial, skipping suffixes", () => {
    expect(defaultDisplayName("Christopher Alexander Montgomery III")).toBe("Christopher M.");
    expect(defaultDisplayName("Martin Luther King Jr.")).toBe("Martin K.");
    expect(defaultDisplayName("Aleksandra Wiśniewska-Kowalczyk")).toBe("Aleksandra W.");
    expect(defaultDisplayName("Jo")).toBe("Jo");
    expect(defaultDisplayName("Sam 🦊")).toBe("Sam 🦊.");
  });
});
