import "server-only";
import { db } from "./db";
import { startOfWeek } from "./dates";
import { streak } from "./streak";

/** Active tasks for today, with whether each is done for its current period and its streak. */
export async function tasksForToday(clientId: string, today: string) {
  const tasks = await db.task.findMany({
    where: { clientId, active: true },
    include: { completions: { orderBy: { day: "desc" }, take: 400 } },
    orderBy: { createdAt: "asc" },
  });
  const week = startOfWeek(today);
  return tasks.map((t) => {
    const period = t.frequency === "DAILY" ? today : t.frequency === "WEEKLY" ? week : "once";
    const days = t.completions.map((c) => c.day);
    return {
      ...t,
      done: days.includes(period),
      streak: t.frequency === "ONCE" ? 0 : streak(days, today, t.frequency === "DAILY" ? "day" : "week"),
    };
  });
}
