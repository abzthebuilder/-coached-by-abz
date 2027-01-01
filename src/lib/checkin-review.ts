import "server-only";
import { db } from "./db";
import { addDays, diffDays } from "./dates";

export type Pose = "FRONT" | "SIDE" | "BACK" | "OTHER";
export type ReviewPhoto = { id: string; day: string; kg: number | null };
export type WeighIn = { id: string | null; n: number; day: string; kg: number }; // n = 0 is the start
export type CheckInReviewData = {
  id: string;
  n: number; // this is check-in number n …
  total: number; // … of this many received
  day: string;
  prevId: string | null;
  nextId: string | null;
  week: number;
  totalWeeks: number | null; // from the active plan's blocks, if there is one
  kg: number | null;
  vsLast: number | null;
  sinceStart: number | null;
  start: { day: string; kg: number } | null;
  goalKg: number | null;
  weighIns: WeighIn[]; // the start, then every check-in with a weight, oldest first
  photos: Partial<Record<Pose, { start: ReviewPhoto; now: ReviewPhoto | null }>>;
};

const round1 = (v: number) => Math.round(v * 10) / 10;

/**
 * Everything the coach's check-in review shows, for one check-in. Callers must have already checked the coach
 * can see this client (requireCoachedClient).
 */
export async function loadCheckInReview(clientId: string, checkInId: string): Promise<CheckInReviewData | null> {
  const [checkIns, profile, plan, photos, firstLog] = await Promise.all([
    db.checkIn.findMany({ where: { clientId }, orderBy: { createdAt: "asc" }, select: { id: true, day: true, bodyWeightKg: true } }),
    db.clientProfile.findUnique({ where: { id: clientId }, select: { startDay: true, goalWeightKg: true } }),
    db.trainingPlan.findFirst({ where: { clientId, active: true }, orderBy: { createdAt: "desc" }, select: { startDay: true, blocks: { select: { weeks: true } } } }),
    db.progressPhoto.findMany({ where: { clientId }, orderBy: [{ day: "asc" }, { createdAt: "asc" }], select: { id: true, day: true, pose: true } }),
    db.dailyLog.findFirst({ where: { clientId, weightKg: { not: null } }, orderBy: { day: "asc" }, select: { day: true, weightKg: true } }),
  ]);
  const i = checkIns.findIndex((c) => c.id === checkInId);
  if (i < 0 || !profile) return null;
  const c = checkIns[i];

  // Weight on a given day: the check-in's own number, else what they logged that day.
  const photoDays = [...new Set(photos.map((p) => p.day))];
  const logs = await db.dailyLog.findMany({ where: { clientId, day: { in: [...photoDays, ...checkIns.map((x) => x.day)] }, weightKg: { not: null } }, select: { day: true, weightKg: true } });
  const logged = new Map(logs.map((l) => [l.day, l.weightKg!]));
  const ciByDay = new Map(checkIns.filter((x) => x.bodyWeightKg != null).map((x) => [x.day, x.bodyWeightKg!]));
  const kgOn = (day: string) => ciByDay.get(day) ?? logged.get(day) ?? null;

  // The start: their first recorded weight, from a daily log or a check-in, whichever came first.
  const firstCi = checkIns.find((x) => x.bodyWeightKg != null);
  const candidates = [
    firstLog ? { day: firstLog.day, kg: firstLog.weightKg! } : null,
    firstCi ? { day: firstCi.day, kg: firstCi.bodyWeightKg! } : null,
  ].filter(Boolean) as { day: string; kg: number }[];
  const start = candidates.sort((a, b) => a.day.localeCompare(b.day))[0] ?? null;

  // The chart: the start (unless the start *is* their first check-in), then every check-in with a weight.
  const startIsCheckIn = !!firstCi && start?.day === firstCi.day && start.kg === firstCi.bodyWeightKg;
  const weighIns: WeighIn[] = start && !startIsCheckIn ? [{ id: null, n: 0, day: start.day, kg: start.kg }] : [];
  checkIns.forEach((x, k) => {
    const v = x.bodyWeightKg ?? logged.get(x.day) ?? null;
    if (v != null) weighIns.push({ id: x.id, n: k + 1, day: x.day, kg: v });
  });

  const kg = c.bodyWeightKg ?? logged.get(c.day) ?? null;
  const prevKg = [...checkIns.slice(0, i)].reverse().map((x) => x.bodyWeightKg ?? logged.get(x.day) ?? null).find((v) => v != null) ?? null;

  // Week of the programme: from the active plan if there is one, otherwise since they started.
  const from = plan?.startDay && plan.startDay <= c.day ? plan.startDay : profile.startDay;
  const week = Math.max(1, Math.floor(diffDays(c.day, from) / 7) + 1);
  const totalWeeks = plan && from === plan.startDay ? plan.blocks.reduce((a, b) => a + b.weeks, 0) || null : null;

  // Photos for each pose: their first one, and the latest one taken by this check-in (up to 3 days after,
  // for photos sent a little late, but before the next check-in). Later photos aren't shown on it.
  const next = checkIns[i + 1];
  const cap = next && next.day > c.day ? addDays(next.day, -1) : addDays(c.day, 3);
  const until = cap < addDays(c.day, 3) ? cap : addDays(c.day, 3);
  const byPose: CheckInReviewData["photos"] = {};
  for (const pose of ["FRONT", "SIDE", "BACK", "OTHER"] as const) {
    const list = photos.filter((p) => p.pose === pose && p.day <= until);
    if (!list.length) continue;
    const toPhoto = (p: (typeof list)[number]): ReviewPhoto => ({ id: p.id, day: p.day, kg: kgOn(p.day) });
    const first = list[0];
    const last = list[list.length - 1];
    byPose[pose] = { start: toPhoto(first), now: last.id !== first.id ? toPhoto(last) : null };
  }

  return {
    id: c.id,
    n: i + 1,
    total: checkIns.length,
    day: c.day,
    prevId: checkIns[i - 1]?.id ?? null,
    nextId: checkIns[i + 1]?.id ?? null,
    week,
    totalWeeks,
    kg,
    vsLast: kg != null && prevKg != null ? round1(kg - prevKg) : null,
    sinceStart: kg != null && start ? round1(kg - start.kg) : null,
    start,
    goalKg: profile.goalWeightKg ?? null,
    weighIns,
    photos: byPose,
  };
}
