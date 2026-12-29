import { db } from "@/lib/db";
import { sha256 } from "@/lib/auth";
import { addDays, fmtDay, todayIn } from "@/lib/dates";
import { parseSteps } from "@/lib/steps-input";

export const dynamic = "force-dynamic";

// An Apple Shortcut on the client's iPhone sends today's step count here. The link itself is the key
// (only its hash is stored), and all it can do is save steps for that one client.
const recent = new Map<string, number[]>();
const reply = (text: string, status = 200) => new Response(text, { status, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });

export async function POST(req: Request, ctx: { params: Promise<{ token: string }> }) {
  const { token } = await ctx.params;
  const hash = sha256(String(token).slice(0, 100));
  const profile = await db.clientProfile.findUnique({ where: { stepsTokenHash: hash }, include: { user: { select: { timezone: true } } } });
  if (!profile || !profile.active) return reply("This link doesn't work any more. Get a new one in the app: Menu → Account → Steps from your iPhone.", 404);

  // At most 60 a day per link is plenty (an automation runs once or a few times a day).
  const now = Date.now();
  const times = (recent.get(hash) ?? []).filter((t) => t > now - 86400000);
  if (times.length >= 60) return reply("Too many updates today. Try again tomorrow.", 429);
  recent.set(hash, [...times, now]);

  // Accept a form field, JSON, a plain number in the body, or ?steps= on the link.
  const url = new URL(req.url);
  const type = req.headers.get("content-type") ?? "";
  let raw: unknown = url.searchParams.get("steps");
  let dayIn: unknown = url.searchParams.get("day");
  try {
    if (type.includes("application/json")) {
      const j = await req.json();
      raw = j?.steps ?? raw;
      dayIn = j?.day ?? dayIn;
    } else if (type.includes("form")) {
      const fd = await req.formData();
      raw = fd.get("steps") ?? raw;
      dayIn = fd.get("day") ?? dayIn;
    } else {
      const t = (await req.text()).slice(0, 20000).trim();
      if (t) raw = t;
    }
  } catch {
    return reply("Couldn't read that. Send the step count in a form field called steps.", 400);
  }
  const steps = parseSteps(raw);
  if (steps === null) return reply("Couldn't find a step count. Send it in a form field called steps, for example steps = 8421.", 400);

  const today = todayIn(profile.user.timezone);
  // Optional: "yesterday", or a date in the last week (for an automation that runs after midnight).
  let day = today;
  if (dayIn === "yesterday") day = addDays(today, -1);
  else if (typeof dayIn === "string" && /^\d{4}-\d{2}-\d{2}$/.test(dayIn) && dayIn <= today && dayIn >= addDays(today, -7)) day = dayIn;

  // Health's total only goes up during a day, so keep whichever is higher (a re-run never lowers it).
  const existing = await db.dailyLog.findUnique({ where: { clientId_day: { clientId: profile.id, day } } });
  const when = day === today ? "today" : fmtDay(day, { weekday: true });
  if (existing?.steps != null && existing.steps >= steps) return reply(`You already have ${existing.steps.toLocaleString("en-GB")} steps for ${when}, so that stays.`);
  await db.dailyLog.upsert({ where: { clientId_day: { clientId: profile.id, day } }, create: { clientId: profile.id, day, steps }, update: { steps } });
  return reply(`Saved ${steps.toLocaleString("en-GB")} steps for ${when}.`);
}
