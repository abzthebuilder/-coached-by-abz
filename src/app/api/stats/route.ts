import { headers } from "next/headers";
import { recordView } from "@/lib/stats";
import { isBot, normalisePath, sourceOf } from "@/lib/stats-rules";

export const dynamic = "force-dynamic";

// The public website sends one small beacon per page view. Nothing is stored that identifies anyone.
export async function POST(req: Request) {
  const ok = () => new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
  const h = await headers();
  // Only from our own pages, and only real browsers.
  if (h.get("sec-fetch-site") && h.get("sec-fetch-site") !== "same-origin") return ok();
  if (isBot(h.get("user-agent"))) return ok();
  const text = (await req.text().catch(() => "")).slice(0, 2000);
  let body: { p?: unknown; r?: unknown };
  try {
    body = JSON.parse(text);
  } catch {
    return ok();
  }
  const path = normalisePath(body.p);
  if (!path) return ok();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "";
  // The referrer is only sent with the first page of a visit, so moving around the site doesn't count as new visits.
  const source = body.r === undefined ? null : sourceOf(body.r, host);
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  await recordView(path, source, ip).catch(() => {});
  return ok();
}
