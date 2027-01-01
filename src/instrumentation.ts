import type { Instrumentation } from "next";

// Runs once when the server starts. Starts the hourly jobs: check-in reminder emails, phone reminders,
// the coach's Monday summary, waiting-application reminders, and deleting applications older than
// 12 months that never became clients.
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.NODE_ENV !== "production" || process.env.DISABLE_REMINDERS === "1") return;
  const { startReminderLoop } = await import("./lib/reminders");
  startReminderLoop();
}

// Server errors: logged as usual, and emailed to the site owner (throttled; see src/lib/alerts.ts).
export const onRequestError: Instrumentation.onRequestError = async (err, request, context) => {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.NODE_ENV !== "production" || process.env.DISABLE_ERROR_ALERTS === "1") return;
  const { reportServerError } = await import("./lib/alerts");
  await reportServerError(err, request.path, context.routePath);
};
