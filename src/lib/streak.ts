import { addDays, startOfWeek } from "./dates";

/**
 * How many days (or weeks) in a row something was done, counting back from today.
 * If today isn't done yet, the streak still counts up to yesterday (it isn't broken until the day ends).
 * `done` holds YYYY-MM-DD days (for weeks: the Monday each week starts on).
 */
export function streak(done: Iterable<string>, today: string, unit: "day" | "week" = "day"): number {
  const set = new Set(done);
  const stepBack = (d: string) => addDays(d, unit === "day" ? -1 : -7);
  let cur = unit === "day" ? today : startOfWeek(today);
  if (!set.has(cur)) cur = stepBack(cur);
  let n = 0;
  while (set.has(cur)) {
    n++;
    cur = stepBack(cur);
  }
  return n;
}

/** Streak lengths worth a small celebration. */
export const STREAK_MILESTONES = [7, 14, 21, 30, 50, 75, 100, 150, 200, 365];
