import { db } from "@/lib/db";
import { addDays, startOfWeek } from "@/lib/dates";
import { activePlan, plannedPerWeek } from "@/lib/progress";

export type WeekShare = {
  start: string;
  end: string;
  workouts: number;
  planned: number;
  volumeKg: number;
  avgSteps: number | null;
  bests: { name: string; kg: number }[];
};

/**
 * What goes on a client's "My week" story image: workouts, weight lifted, average steps and any
 * new best lifts this week (Monday to today). Deliberately no body weight, photos or measurements.
 */
export async function weekShareData(clientId: string, today: string): Promise<WeekShare> {
  const start = startOfWeek(today);
  const [plan, logs, daily] = await Promise.all([
    activePlan(clientId),
    db.workoutLog.findMany({ where: { clientId, day: { gte: start, lte: today } }, include: { sets: true } }),
    db.dailyLog.findMany({ where: { clientId, day: { gte: start, lte: today }, steps: { not: null } }, select: { steps: true } }),
  ]);
  const sets = logs.flatMap((l) => l.sets);
  const tops = new Map<string, { name: string; kg: number }>();
  for (const s of sets) if (s.weightKg > 0 && s.weightKg > (tops.get(s.exerciseKey)?.kg ?? 0)) tops.set(s.exerciseKey, { name: s.exerciseName, kg: s.weightKg });
  const before = tops.size
    ? await db.setLog.groupBy({
        by: ["exerciseKey"],
        where: { exerciseKey: { in: [...tops.keys()] }, workoutLog: { clientId, day: { lt: start } } },
        _max: { weightKg: true },
      })
    : [];
  const bests = before
    .filter((b) => b._max.weightKg !== null && (tops.get(b.exerciseKey)?.kg ?? 0) > b._max.weightKg)
    .map((b) => tops.get(b.exerciseKey)!)
    .sort((a, b) => b.kg - a.kg)
    .slice(0, 3);
  const steps = daily.map((d) => d.steps!).filter((n) => n > 0);
  return {
    start,
    end: addDays(start, 6),
    workouts: logs.length,
    planned: plannedPerWeek(plan, today),
    volumeKg: Math.round(sets.reduce((v, s) => v + s.weightKg * s.reps, 0)),
    avgSteps: steps.length ? Math.round(steps.reduce((a, b) => a + b, 0) / steps.length) : null,
    bests,
  };
}

/** Is there anything worth sharing yet this week? */
export async function hasWeekToShare(clientId: string, today: string) {
  const start = startOfWeek(today);
  const [w, d] = await Promise.all([
    db.workoutLog.count({ where: { clientId, day: { gte: start, lte: today } } }),
    db.dailyLog.count({ where: { clientId, day: { gte: start, lte: today }, steps: { gt: 0 } } }),
  ]);
  return w + d > 0;
}
