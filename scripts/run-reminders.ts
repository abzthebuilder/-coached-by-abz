// Runs the hourly jobs now: check-in reminders, phone reminders, the Monday summary, waiting-application
// reminders and deleting old applications. The app does this on its own; this script is for testing or
// running it by hand:  npx tsx --conditions=react-server scripts/run-reminders.ts
// (REMINDER_NOW=2026-12-28T09:00:00Z pretends it's that time.)
import "dotenv/config";
import { runCheckInReminders, runCoachSummaries, runLeadReminders, runPhoneReminders } from "../src/lib/reminders";
import { purgeStaleLeads } from "../src/lib/maintenance";
import { db } from "../src/lib/db";

async function main() {
  const now = process.env.REMINDER_NOW ? new Date(process.env.REMINDER_NOW) : new Date();
  console.log(`check-in reminders sent: ${await runCheckInReminders(now)}`);
  console.log(`phone reminders sent: ${JSON.stringify(await runPhoneReminders(now))}`);
  console.log(`Monday summaries emailed: ${await runCoachSummaries(now)}`);
  console.log(`waiting-application reminders emailed: ${await runLeadReminders(now)}`);
  console.log(`old applications deleted: ${await purgeStaleLeads(now)}`);
}

main().finally(() => db.$disconnect());
