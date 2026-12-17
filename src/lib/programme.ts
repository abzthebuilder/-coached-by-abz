import { addDays, diffDays } from "./dates";

/**
 * A training plan is a run of blocks (e.g. Accumulation 4 weeks, Strength 4 weeks), each with workouts
 * placed on days 1-7 of the week. Weeks count from the plan's start day, not from Monday.
 * Pure functions only, so the client's Training page can use them too.
 */

export type ProgWorkout = { id: string; days: number[] };
export type ProgBlock<W extends ProgWorkout = ProgWorkout> = { id: string; name: string; weeks: number; workouts: W[] };
export type ProgLog = { planWorkoutId: string | null; day: string };

export const DAYS = [1, 2, 3, 4, 5, 6, 7] as const;
export const MAX_BLOCK_WEEKS = 52;

export function blockLabel(index: number, name: string): string {
  return name.trim() ? `Block ${index + 1} · ${name.trim()}` : `Block ${index + 1}`;
}

export function totalWeeks(blocks: { weeks: number }[]): number {
  return blocks.reduce((s, b) => s + b.weeks, 0);
}

/** Programme week (1-based) that `day` falls in. Days before the start count as week 1. */
export function weekOf(startDay: string, day: string): number {
  return Math.max(1, Math.floor(diffDays(day, startDay) / 7) + 1);
}

export function weekRange(startDay: string, week: number): { from: string; to: string } {
  return { from: addDays(startDay, 7 * (week - 1)), to: addDays(startDay, 7 * week - 1) };
}

/** First and last programme week of block i. */
export function blockSpan(blocks: { weeks: number }[], i: number): { first: number; last: number } {
  const first = 1 + totalWeeks(blocks.slice(0, i));
  return { first, last: first + blocks[i].weeks - 1 };
}

/** The block that covers a programme week. After the last week the final block carries on. */
export function blockIndexForWeek(blocks: { weeks: number }[], week: number): number {
  let end = 0;
  for (let i = 0; i < blocks.length; i++) {
    end += blocks[i].weeks;
    if (week <= end) return i;
  }
  return Math.max(0, blocks.length - 1);
}

export function programmeNow(plan: { startDay: string; blocks: { weeks: number }[] }, today: string) {
  const total = totalWeeks(plan.blocks);
  const week = weekOf(plan.startDay, today);
  return {
    week,
    total,
    started: today >= plan.startDay,
    finished: total > 0 && week > total,
    blockIndex: blockIndexForWeek(plan.blocks, week),
  };
}

/** Workouts on a day of the week, in the block's order. */
export function workoutsOnDay<W extends ProgWorkout>(block: ProgBlock<W>, day: number): W[] {
  return block.workouts.filter((w) => w.days.includes(day));
}

/** Every scheduled (day, workout) pair in a block, day by day. Optional workouts (no days) are left out. */
export function slots<W extends ProgWorkout>(block: ProgBlock<W>): { day: number; workout: W }[] {
  return DAYS.flatMap((day) => workoutsOnDay(block, day).map((workout) => ({ day, workout })));
}

/** Sessions a week the block asks for. */
export function sessionsPerWeek(block: ProgBlock | undefined): number {
  return block ? slots(block).length : 0;
}

/**
 * Which slots are done in a programme week. A workout on days 1 and 4 logged once that week
 * counts as day 1 done; logged twice, both. Keys are `${workoutId}:${day}`, or `${workoutId}:any`
 * for an optional workout.
 */
export function doneInWeek(block: ProgBlock, logs: ProgLog[], startDay: string, week: number): Set<string> {
  const count = new Map<string, number>();
  for (const l of logs) {
    if (!l.planWorkoutId || weekOf(startDay, l.day) !== week) continue;
    count.set(l.planWorkoutId, (count.get(l.planWorkoutId) ?? 0) + 1);
  }
  const done = new Set<string>();
  for (const w of block.workouts) {
    const n = count.get(w.id) ?? 0;
    if (w.days.length === 0) {
      if (n > 0) done.add(`${w.id}:any`);
      continue;
    }
    [...w.days].sort((a, b) => a - b).slice(0, n).forEach((d) => done.add(`${w.id}:${d}`));
  }
  return done;
}

/** The first scheduled session not yet logged this week, or null when the week is done. */
export function nextSlot<W extends ProgWorkout>(block: ProgBlock<W>, logs: ProgLog[], startDay: string, week: number) {
  const done = doneInWeek(block, logs, startDay, week);
  return slots(block).find((s) => !done.has(`${s.workout.id}:${s.day}`)) ?? null;
}

/** Clean, sorted, unique days 1-7. */
export function cleanDays(xs: unknown[]): number[] {
  return [...new Set(xs.map(Number).filter((d) => Number.isInteger(d) && d >= 1 && d <= 7))].sort((a, b) => a - b);
}

/** "Day 1", "Days 1 & 4", "Days 1, 3 & 5", or "Optional" when no days are set. */
export function daysLabel(days: number[]): string {
  if (days.length === 0) return "Optional";
  if (days.length === 1) return `Day ${days[0]}`;
  return `Days ${days.slice(0, -1).join(", ")} & ${days[days.length - 1]}`;
}
