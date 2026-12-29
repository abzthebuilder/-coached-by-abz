// Reminders and summaries. Runs hourly inside the app (see src/instrumentation.ts); safe to run more often:
// each one is claimed in the database before it's sent, so it can never go out twice.
import { db } from "./db";
import { checkInStatus } from "./checkin-schedule";
import { addDays, DEFAULT_TZ, diffDays, isValidTimezone, startOfWeek, todayIn } from "./dates";
import { emailEnabled, sendEmail } from "./email";
import { emails } from "./email-templates";
import { coachAwake, eveningNudge, LEAD_WAIT_HOURS, shouldRemind, summaryDue, trainingNudge } from "./reminder-rules";
import { publicBaseUrl } from "./url";
import { purgeStaleLeads } from "./maintenance";
import { sendPush } from "./push";
import { activePlan, currentTarget, plannedPerWeek } from "./progress";
import { roster } from "./coach";

function hourIn(tz: string, now: Date): number {
  const safe = isValidTimezone(tz) ? tz : DEFAULT_TZ;
  return Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hour12: false, timeZone: safe }).format(now)) % 24;
}

export async function runCheckInReminders(now: Date = new Date()): Promise<number> {
  const base = publicBaseUrl();
  if (!emailEnabled() || !base) return 0;
  const clients = await db.clientProfile.findMany({
    where: { active: true },
    include: { user: true, checkIns: { orderBy: { createdAt: "desc" }, take: 1, select: { day: true } } },
  });
  let sent = 0;
  for (const c of clients) {
    const status = checkInStatus(
      { frequency: c.checkInFrequency, weekday: c.checkInWeekday, monthDay: c.checkInMonthDay, startDay: c.startDay },
      todayIn(c.user.timezone, now),
      c.checkIns[0]?.day ?? null,
    );
    if (!shouldRemind(status, hourIn(c.user.timezone, now), c.lastReminderDueDay)) continue;
    // Claim this reminder first so two runs can never send it twice.
    const claimed = await db.clientProfile.updateMany({
      where: { id: c.id, OR: [{ lastReminderDueDay: null }, { lastReminderDueDay: { not: status.dueDay } }] },
      data: { lastReminderDueDay: status.dueDay },
    });
    if (claimed.count !== 1) continue;
    if (await sendEmail(emails.reminder(c.user.email, c.user.name, `${base}/app/check-ins/new`))) sent++;
  }
  return sent;
}

/** Phone reminders: 8pm if steps or food aren't logged, and a training nudge when today counts. Push only. */
export async function runPhoneReminders(now: Date = new Date()): Promise<{ evening: number; training: number }> {
  const sent = { evening: 0, training: 0 };
  const clients = await db.clientProfile.findMany({
    where: { active: true, OR: [{ remindEvening: true }, { remindTraining: true }], user: { pushSubscriptions: { some: {} } } },
    include: { user: { select: { id: true, timezone: true } } },
  });
  for (const c of clients) {
    const today = todayIn(c.user.timezone, now);
    if (c.startDay > today) continue;
    const localHour = hourIn(c.user.timezone, now);

    if (c.remindEvening && c.lastEveningReminder !== today) {
      const [log, food, target] = await Promise.all([
        db.dailyLog.findUnique({ where: { clientId_day: { clientId: c.id, day: today } }, select: { steps: true, calories: true } }),
        db.foodEntry.count({ where: { clientId: c.id, day: today } }),
        currentTarget(c.id, today),
      ]);
      const nudge = eveningNudge({
        localHour,
        today,
        lastSent: c.lastEveningReminder,
        stepsLogged: log?.steps != null,
        foodLogged: food > 0 || log?.calories != null,
        expectsFood: (target?.calories ?? 0) > 0,
      });
      if (nudge && (await claim(c.id, "lastEveningReminder", today))) {
        await sendPush([{ userId: c.user.id, url: "/app" }], { ...nudge, tag: `evening-${today}` });
        sent.evening++;
      }
    }

    if (c.remindTraining && c.lastTrainingReminder !== today) {
      const plan = await activePlan(c.id);
      const planned = plannedPerWeek(plan, today);
      if (planned > 0) {
        const logs = await db.workoutLog.findMany({ where: { clientId: c.id, day: { gte: startOfWeek(today), lte: today } }, select: { day: true } });
        const left = trainingNudge({
          localHour,
          today,
          lastSent: c.lastTrainingReminder,
          planned,
          doneThisWeek: logs.length,
          trainedToday: logs.some((l) => l.day === today),
        });
        if (left && (await claim(c.id, "lastTrainingReminder", today))) {
          await sendPush([{ userId: c.user.id, url: "/app/training" }], {
            title: "Training today?",
            body: `${left === 1 ? "1 workout" : `${left} workouts`} left this week. Today's a good day to get one done.`,
            tag: `training-${today}`,
          });
          sent.training++;
        }
      }
    }
  }
  return sent;
}

async function claim(clientId: string, field: "lastEveningReminder" | "lastTrainingReminder", today: string) {
  const res = await db.clientProfile.updateMany({
    where: { id: clientId, OR: [{ [field]: null }, { [field]: { not: today } }] },
    data: { [field]: today },
  });
  return res.count === 1;
}

/** Monday morning summary for each coach: email if it's set up, and a phone notification. */
export async function runCoachSummaries(now: Date = new Date()): Promise<number> {
  const base = publicBaseUrl() ?? "";
  const coaches = await db.user.findMany({ where: { role: "COACH" }, select: { id: true, email: true, timezone: true, lastSummaryDay: true } });
  let sent = 0;
  for (const coach of coaches) {
    const today = todayIn(coach.timezone, now);
    if (!summaryDue(hourIn(coach.timezone, now), today, coach.lastSummaryDay)) continue;
    const claimed = await db.user.updateMany({
      where: { id: coach.id, OR: [{ lastSummaryDay: null }, { lastSummaryDay: { not: today } }] },
      data: { lastSummaryDay: today },
    });
    if (claimed.count !== 1) continue;
    const [rows, checkIns, newLeads] = await Promise.all([
      roster(coach.id),
      db.checkIn.findMany({
        where: { client: { coachId: coach.id }, day: { gte: addDays(today, -7), lte: addDays(today, -1) } },
        select: { client: { select: { user: { select: { name: true } } } } },
      }),
      db.lead.count({ where: { coachId: coach.id, status: "NEW" } }),
    ]);
    const active = rows.filter((r) => r.active);
    const needsReply = active.filter((r) => r.lastCheckIn && !r.lastCheckIn.replied);
    const summary = {
      checkedIn: [...new Set(checkIns.map((c) => c.client.user.name))],
      needsReply: needsReply.map((r) => r.name),
      overdue: active.filter((r) => r.status.state === "overdue" && !needsReply.includes(r)).map((r) => r.name),
      quiet: active
        .filter((r) => diffDays(r.today, r.startDay) >= 4 && (!r.lastLogDay || diffDays(r.today, r.lastLogDay) >= 4))
        .map((r) => r.name),
      newLeads,
    };
    if (emailEnabled() && base && (await sendEmail(emails.weekSummary(coach.email, summary, `${base}/coach`)))) sent++;
    const todo = [
      summary.needsReply.length && `${summary.needsReply.length} to reply to`,
      summary.overdue.length && `${summary.overdue.length} overdue`,
      summary.quiet.length && `${summary.quiet.length} gone quiet`,
      summary.newLeads && `${summary.newLeads} new ${summary.newLeads === 1 ? "application" : "applications"}`,
    ].filter(Boolean);
    await sendPush([{ userId: coach.id, url: "/coach" }], {
      title: "Your Monday summary",
      body: todo.length ? `${todo.join(", ")}.` : `${summary.checkedIn.length} checked in last week. Nothing needs you right now.`,
      tag: `summary-${today}`,
    });
  }
  return sent;
}

/** Tells the coach about applications nobody has answered after 2 days. Once per application, daytime only. */
export async function runLeadReminders(now: Date = new Date()): Promise<number> {
  const base = publicBaseUrl() ?? "";
  const cutoff = new Date(now.getTime() - LEAD_WAIT_HOURS * 3600_000);
  const leads = await db.lead.findMany({
    where: { status: "NEW", remindedAt: null, createdAt: { lt: cutoff } },
    select: { id: true, name: true, coachId: true, coach: { select: { email: true, timezone: true } } },
    orderBy: { createdAt: "asc" },
  });
  const byCoach = new Map<string, typeof leads>();
  for (const l of leads) byCoach.set(l.coachId, [...(byCoach.get(l.coachId) ?? []), l]);
  let sent = 0;
  for (const [coachId, list] of byCoach) {
    const coach = list[0].coach;
    if (!coachAwake(hourIn(coach.timezone, now))) continue;
    const claimed = await db.lead.updateMany({ where: { id: { in: list.map((l) => l.id) }, remindedAt: null }, data: { remindedAt: now } });
    if (claimed.count === 0) continue;
    const names = list.map((l) => l.name);
    const link = list.length === 1 ? `${base}/coach/leads/${list[0].id}` : `${base}/coach/leads`;
    if (emailEnabled() && base && (await sendEmail(emails.leadsWaiting(coach.email, names, link)))) sent++;
    await sendPush([{ userId: coachId, url: list.length === 1 ? `/coach/leads/${list[0].id}` : "/coach/leads" }], {
      title: list.length === 1 ? `${names[0]} is still waiting` : `${list.length} applications still waiting`,
      body: "They applied over 2 days ago. Tap to reply.",
      tag: "leads-waiting",
    });
  }
  return sent;
}

let started = false;
export function startReminderLoop() {
  if (started) return;
  started = true;
  const run = () => {
    runCheckInReminders().catch((e) => console.error("Reminder run failed", e));
    runPhoneReminders().catch((e) => console.error("Phone reminders failed", e));
    runCoachSummaries().catch((e) => console.error("Monday summary failed", e));
    runLeadReminders().catch((e) => console.error("Application reminders failed", e));
    purgeStaleLeads().catch((e) => console.error("Lead clean-up failed", e));
  };
  setTimeout(run, 60_000);
  setInterval(run, 60 * 60_000);
}
