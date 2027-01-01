import "server-only";
import { db } from "./db";
import { addDays, DEFAULT_TZ, todayIn } from "./dates";
import { SITE_PAGES, SOURCES } from "./stats-rules";

// The same person reloading a page doesn't count again for 30 minutes. The key (which includes the
// IP address) only ever lives in memory here, and is never written anywhere.
const recent = new Map<string, number>();
const REPEAT_MS = 30 * 60000;

export async function recordView(path: string, source: string | null, ip: string) {
  const now = Date.now();
  const key = `${ip}|${path}`;
  if ((recent.get(key) ?? 0) > now - REPEAT_MS) return false;
  recent.set(key, now);
  if (recent.size > 5000) for (const [k, t] of recent) if (t < now - REPEAT_MS) recent.delete(k);
  const day = todayIn(DEFAULT_TZ);
  const bump = (p: string) => db.pageStat.upsert({ where: { day_path: { day, path: p } }, create: { day, path: p, views: 1 }, update: { views: { increment: 1 } } });
  await bump(path);
  // A visit's source is stored as "@instagram" etc. alongside the pages.
  if (source) await bump(`@${source}`);
  return true;
}

export type SiteStats = {
  days: { day: string; views: number }[];
  total: number;
  pages: { path: string; label: string; views: number }[];
  sources: { key: string; label: string; visits: number }[];
  applyViews: number;
  applications: number;
};

export async function siteStats(coachId: string, days = 30): Promise<SiteStats> {
  const today = todayIn(DEFAULT_TZ);
  const from = addDays(today, -(days - 1));
  const rows = await db.pageStat.findMany({ where: { day: { gte: from, lte: today } } });
  const pageRows = rows.filter((r) => !r.path.startsWith("@"));
  const byDay = new Map<string, number>();
  const byPath = new Map<string, number>();
  const bySource = new Map<string, number>();
  for (const r of pageRows) {
    byDay.set(r.day, (byDay.get(r.day) ?? 0) + r.views);
    byPath.set(r.path, (byPath.get(r.path) ?? 0) + r.views);
  }
  for (const r of rows) if (r.path.startsWith("@")) bySource.set(r.path.slice(1), (bySource.get(r.path.slice(1)) ?? 0) + r.views);
  const applications = await db.lead.count({ where: { coachId, createdAt: { gte: new Date(Date.now() - days * 86400000) } } });
  return {
    days: Array.from({ length: days }, (_, i) => addDays(from, i)).map((day) => ({ day, views: byDay.get(day) ?? 0 })),
    total: pageRows.reduce((a, r) => a + r.views, 0),
    pages: [...byPath].map(([path, views]) => ({ path, label: SITE_PAGES[path] ?? path, views })).sort((a, b) => b.views - a.views),
    sources: [...bySource].map(([key, visits]) => ({ key, label: SOURCES[key] ?? key, visits })).sort((a, b) => b.visits - a.visits),
    applyViews: byPath.get("/apply") ?? 0,
    applications,
  };
}
