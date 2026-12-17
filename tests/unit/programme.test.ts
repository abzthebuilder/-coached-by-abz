import { describe, expect, it } from "vitest";
import { blockIndexForWeek, blockSpan, cleanDays, daysLabel, doneInWeek, nextSlot, programmeNow, slots, weekOf, weekRange } from "@/lib/programme";
import { EXERCISE_GROUPS, REP_OPTIONS } from "@/content/exercises";

const upper = { id: "u", days: [1, 4] };
const lower = { id: "l", days: [2, 5] };
const extra = { id: "x", days: [] };
const blocks = [
  { id: "a", name: "Accumulation", weeks: 4, workouts: [upper, lower, extra] },
  { id: "s", name: "Strength", weeks: 4, workouts: [{ id: "u2", days: [1, 4] }] },
];
const start = "2026-12-07"; // a Monday

describe("programme weeks and blocks", () => {
  it("counts weeks from the start day, with earlier days in week 1", () => {
    expect(weekOf(start, "2026-12-07")).toBe(1);
    expect(weekOf(start, "2026-12-13")).toBe(1);
    expect(weekOf(start, "2026-12-14")).toBe(2);
    expect(weekOf(start, "2026-11-30")).toBe(1);
    expect(weekRange(start, 2)).toEqual({ from: "2026-12-14", to: "2026-12-20" });
  });
  it("finds the block for a week and keeps the last block going after the end", () => {
    expect(blockSpan(blocks, 1)).toEqual({ first: 5, last: 8 });
    expect(blockIndexForWeek(blocks, 4)).toBe(0);
    expect(blockIndexForWeek(blocks, 5)).toBe(1);
    expect(blockIndexForWeek(blocks, 30)).toBe(1);
    expect(programmeNow({ startDay: start, blocks }, "2026-12-20")).toMatchObject({ week: 2, total: 8, started: true, finished: false, blockIndex: 0 });
    expect(programmeNow({ startDay: start, blocks }, "2027-02-01")).toMatchObject({ week: 9, finished: true, blockIndex: 1 });
    expect(programmeNow({ startDay: start, blocks }, "2026-12-01")).toMatchObject({ week: 1, started: false });
  });
});

describe("sessions done in a week", () => {
  it("lists sessions day by day and leaves optional ones out", () => {
    expect(slots(blocks[0]).map((s) => `${s.day}${s.workout.id}`)).toEqual(["1u", "2l", "4u", "5l"]);
  });
  it("fills a workout's days in order as it's logged, only within that week", () => {
    const logs = [
      { planWorkoutId: "u", day: "2026-12-15" },
      { planWorkoutId: "l", day: "2026-12-16" },
      { planWorkoutId: "u", day: "2026-12-10" }, // week 1
      { planWorkoutId: "x", day: "2026-12-19" },
      { planWorkoutId: null, day: "2026-12-15" },
    ];
    expect([...doneInWeek(blocks[0], logs, start, 2)].sort()).toEqual(["l:2", "u:1", "x:any"]);
    expect(nextSlot(blocks[0], logs, start, 2)).toMatchObject({ day: 4, workout: { id: "u" } });
    const all = [...logs, { planWorkoutId: "u", day: "2026-12-17" }, { planWorkoutId: "l", day: "2026-12-18" }];
    expect(nextSlot(blocks[0], all, start, 2)).toBeNull();
  });
});

describe("helpers", () => {
  it("cleans and labels days", () => {
    expect(cleanDays(["4", "1", "9", "x", "4", "0"])).toEqual([1, 4]);
    expect(daysLabel([])).toBe("Optional");
    expect(daysLabel([3])).toBe("Day 3");
    expect(daysLabel([1, 3, 5])).toBe("Days 1, 3 & 5");
  });
  it("has no exercise or rep option listed twice", () => {
    const names = EXERCISE_GROUPS.flatMap((g) => g.names.map((n) => n.toLowerCase()));
    expect(new Set(names).size).toBe(names.length);
    expect(new Set(REP_OPTIONS).size).toBe(REP_OPTIONS.length);
    expect(REP_OPTIONS.every((r) => r.length <= 30)).toBe(true);
  });
});
