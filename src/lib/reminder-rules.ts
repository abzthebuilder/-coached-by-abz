import { weekday } from "./dates";
import type { CheckInStatus } from "./checkin-schedule";

export const REMINDER_HOUR = 9; // local time, so nobody gets a reminder in the middle of the night

/** Remind the day before a check-in is due, once per due date, from 9am the client's time. */
export function shouldRemind(status: CheckInStatus, localHour: number, lastReminderDueDay: string | null): boolean {
  return status.daysUntil === 1 && localHour >= REMINDER_HOUR && lastReminderDueDay !== status.dueDay;
}

// ---------- Phone reminders (client can switch each off in Account) ----------


export const EVENING_HOUR = 20; // 8pm
export const TRAINING_HOUR = 11; // late morning, so there's still time to fit a session in
export const LATEST_HOUR = 21; // nothing after 9:59pm local time
export const SUMMARY_HOUR = 8; // Monday summary email to the coach
export const LEAD_WAIT_HOURS = 48; // remind the coach about an application still waiting after this long

type Nudge = { title: string; body: string };

/** 8pm: a nudge for whichever of steps and food isn't logged yet today. Null when there's nothing to say. */
export function eveningNudge(o: {
  localHour: number;
  today: string;
  lastSent: string | null;
  stepsLogged: boolean;
  foodLogged: boolean;
  expectsFood: boolean; // they have calorie targets, so they're logging food
}): Nudge | null {
  if (o.localHour < EVENING_HOUR || o.localHour > LATEST_HOUR || o.lastSent === o.today) return null;
  const steps = !o.stepsLogged;
  const food = o.expectsFood && !o.foodLogged;
  if (!steps && !food) return null;
  if (steps && food) return { title: "Log today's steps and food", body: "Takes a minute, and keeps your week accurate." };
  if (steps) return { title: "Log today's steps", body: "Check your phone's step count and pop it in before bed." };
  return { title: "Log today's food", body: "Add what you've eaten today while you still remember it." };
}

/** How many workouts are left this week when today counts towards finishing them; 0 means don't nudge. */
export function trainingNudge(o: {
  localHour: number;
  today: string;
  lastSent: string | null;
  planned: number;
  doneThisWeek: number;
  trainedToday: boolean;
}): number {
  if (o.localHour < TRAINING_HOUR || o.localHour > LATEST_HOUR || o.lastSent === o.today || o.trainedToday) return 0;
  const remaining = o.planned - o.doneThisWeek;
  const daysLeft = 7 - ((weekday(o.today) + 6) % 7); // including today; Monday = 7, Sunday = 1
  return remaining > 0 && remaining >= daysLeft ? remaining : 0;
}

/** Monday morning, once. */
export function summaryDue(localHour: number, today: string, lastSummaryDay: string | null): boolean {
  return weekday(today) === 1 && localHour >= SUMMARY_HOUR && localHour <= LATEST_HOUR && lastSummaryDay !== today;
}

/** Daytime only, so the coach isn't buzzed at night. */
export function coachAwake(localHour: number): boolean {
  return localHour >= 9 && localHour <= LATEST_HOUR;
}
