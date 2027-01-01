// Emails the site owner when the server hits an error, so problems don't go unnoticed.
// Sends to ALERT_EMAIL if set, otherwise the coach's login email. Never more than one email per problem
// per hour, or 10 an hour in all. Only technical details go in the email: no request bodies or client data.
import { db } from "./db";
import { emailEnabled, sendEmail } from "./email";
import { emails } from "./email-templates";
import { publicBaseUrl } from "./url";

const HOUR = 3600_000;
const MAX_PER_HOUR = 10;
const lastSent = new Map<string, number>();
let windowStart = 0;
let windowCount = 0;

// Next.js uses thrown errors for redirects and "not found"; those aren't problems.
const IGNORED = /^(NEXT_REDIRECT|NEXT_NOT_FOUND|NEXT_HTTP_ERROR_FALLBACK|DYNAMIC_SERVER_USAGE|BAILOUT_TO_CLIENT_SIDE_RENDERING)/;

/**
 * One line, no personal details. Database errors can quote the query they were running (which may hold an
 * email address or name), so for those keep only which call failed and the reason on the last line.
 */
export function cleanMessage(raw: string): string {
  const lines = raw.split("\n").map((l) => l.trim()).filter(Boolean);
  let msg = lines.join(" ");
  const call = lines.find((l) => /^Invalid `prisma\./.test(l));
  if (call) msg = `${call.replace(/ invocation.*$/, "")}: ${lines[lines.length - 1]}`;
  return (
    msg
      .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, "[email]")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 300) || "Unknown error"
  );
}

/** True if this error should be emailed now; records it so repeats within the hour are skipped. */
export function shouldAlert(signature: string, now = Date.now()): boolean {
  if ((lastSent.get(signature) ?? -Infinity) > now - HOUR) return false;
  if (now - windowStart > HOUR) {
    windowStart = now;
    windowCount = 0;
  }
  if (windowCount >= MAX_PER_HOUR) return false;
  windowCount++;
  lastSent.set(signature, now);
  if (lastSent.size > 500) lastSent.delete(lastSent.keys().next().value!);
  return true;
}

export async function reportServerError(err: unknown, path: string, routePath?: string): Promise<void> {
  try {
    const e = err as { message?: unknown; digest?: unknown; name?: unknown };
    const message = cleanMessage(String(e?.message ?? err));
    const digest = typeof e?.digest === "string" ? e.digest : undefined;
    if (IGNORED.test(message) || (digest && IGNORED.test(digest))) return;
    if (!emailEnabled() && !process.env.EMAIL_DEV_LOG) return;
    // Group by page and the start of the message, so one fault on many pages doesn't flood the inbox.
    const where = (routePath || path.split("?")[0] || "/").slice(0, 120);
    if (!shouldAlert(`${where}|${message.slice(0, 80)}`)) return;
    const to =
      process.env.ALERT_EMAIL?.trim() ||
      (await db.user.findFirst({ where: { role: "COACH" }, orderBy: { createdAt: "asc" }, select: { email: true } }))?.email;
    if (!to) return;
    const when = new Date().toLocaleString("en-GB", { timeZone: "Europe/London", dateStyle: "medium", timeStyle: "short" });
    await sendEmail(emails.errorAlert(to, { message, where, when, ref: digest }, publicBaseUrl() ?? "/"));
  } catch (e) {
    console.error("Could not send error alert", e);
  }
}
