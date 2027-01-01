import { describe, expect, it } from "vitest";
import { eveningNudge, summaryDue, trainingNudge } from "../../src/lib/reminder-rules";

// 2026-12-28 is a Monday; 2026-12-31 a Thursday; 2027-01-03 a Sunday.
describe("eveningNudge", () => {
  const base = { localHour: 20, today: "2026-12-31", lastSent: null, stepsLogged: false, foodLogged: false, expectsFood: true };
  it("asks for whatever is missing", () => {
    expect(eveningNudge(base)?.title).toBe("Log today's steps and food");
    expect(eveningNudge({ ...base, foodLogged: true })?.title).toBe("Log today's steps");
    expect(eveningNudge({ ...base, stepsLogged: true })?.title).toBe("Log today's food");
    expect(eveningNudge({ ...base, stepsLogged: true, expectsFood: false })).toBeNull();
    expect(eveningNudge({ ...base, stepsLogged: true, foodLogged: true })).toBeNull();
  });
  it("only in the evening, once a day", () => {
    expect(eveningNudge({ ...base, localHour: 19 })).toBeNull();
    expect(eveningNudge({ ...base, localHour: 22 })).toBeNull();
    expect(eveningNudge({ ...base, lastSent: "2026-12-31" })).toBeNull();
    expect(eveningNudge({ ...base, lastSent: "2026-12-30" })).not.toBeNull();
  });
});

describe("trainingNudge", () => {
  const base = { localHour: 11, today: "2026-12-31", lastSent: null, planned: 4, doneThisWeek: 0, trainedToday: false };
  it("nudges when every remaining day is needed", () => {
    expect(trainingNudge(base)).toBe(4); // Thursday: 4 days left, 4 to do
    expect(trainingNudge({ ...base, doneThisWeek: 1 })).toBe(0); // 3 to do in 4 days: a rest day is fine
    expect(trainingNudge({ ...base, today: "2027-01-03", doneThisWeek: 3 })).toBe(1); // Sunday, 1 left
    expect(trainingNudge({ ...base, today: "2026-12-28", planned: 7 })).toBe(7);
    expect(trainingNudge({ ...base, today: "2026-12-28" })).toBe(0); // Monday, 4 in 7 days
  });
  it("not if they trained today, already reminded, no plan, or outside hours", () => {
    expect(trainingNudge({ ...base, trainedToday: true })).toBe(0);
    expect(trainingNudge({ ...base, lastSent: "2026-12-31" })).toBe(0);
    expect(trainingNudge({ ...base, planned: 0 })).toBe(0);
    expect(trainingNudge({ ...base, localHour: 10 })).toBe(0);
    expect(trainingNudge({ ...base, localHour: 22 })).toBe(0);
  });
});

describe("summaryDue", () => {
  it("Monday from 8am, once", () => {
    expect(summaryDue(8, "2026-12-28", null)).toBe(true);
    expect(summaryDue(7, "2026-12-28", null)).toBe(false);
    expect(summaryDue(9, "2026-12-28", "2026-12-28")).toBe(false);
    expect(summaryDue(9, "2026-12-29", null)).toBe(false);
  });
});

import { shouldAlert } from "../../src/lib/alerts";
describe("shouldAlert", () => {
  it("emails each problem at most once an hour, and 10 an hour in all", () => {
    const t = 1_000_000_000;
    expect(shouldAlert("/app|boom", t)).toBe(true);
    expect(shouldAlert("/app|boom", t + 60_000)).toBe(false);
    expect(shouldAlert("/app|boom", t + 3600_001)).toBe(true);
    let n = 0;
    for (let i = 0; i < 20; i++) if (shouldAlert(`/p${i}|x`, t + 3600_002)) n++;
    expect(n).toBe(9); // one already used in this hour
  });
});

import { cleanMessage } from "../../src/lib/alerts";
describe("cleanMessage", () => {
  it("drops the query from database errors and hides email addresses", () => {
    const prisma = 'Invalid `prisma.user.findUnique()` invocation:\n\n{\n  where: {\n    email: "sam@example.com"\n  }\n}\n\nCan\'t reach database server at `db:5432`';
    expect(cleanMessage(prisma)).toBe("Invalid `prisma.user.findUnique()`: Can't reach database server at `db:5432`");
    expect(cleanMessage("No account for sam.jones+x@mail.co.uk found")).toBe("No account for [email] found");
    expect(cleanMessage("")).toBe("Unknown error");
  });
});
