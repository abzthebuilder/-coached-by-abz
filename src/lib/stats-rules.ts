// Visitor counting rules for the public website. No cookies, and nothing that identifies a person
// is stored: just "this page was viewed on this day", and where visits came from (like Instagram).

/** The public pages that are counted. Anything else is ignored, so the table can't fill with junk. */
export const SITE_PAGES: Record<string, string> = {
  "/": "Home",
  "/coaching": "Coaching",
  "/about": "About",
  "/get-started": "Get started",
  "/apply": "Apply",
  "/privacy": "Privacy policy",
  "/terms": "Terms",
};

export const SOURCES: Record<string, string> = {
  instagram: "Instagram",
  tiktok: "TikTok",
  facebook: "Facebook",
  youtube: "YouTube",
  google: "Google",
  bing: "Bing",
  duckduckgo: "DuckDuckGo",
  x: "X (Twitter)",
  whatsapp: "WhatsApp",
  linktree: "Linktree",
  email: "Email",
  other: "Other websites",
  direct: "Typed in, bookmarks or apps",
};

/** "/apply/" → "/apply"; unknown pages → null. Query strings and #fragments are dropped. */
export function normalisePath(raw: unknown): string | null {
  if (typeof raw !== "string" || raw.length > 200) return null;
  const p = raw.split(/[?#]/)[0].replace(/\/+$/, "") || "/";
  return p in SITE_PAGES ? p : null;
}

/** Which source a visit came from, from the referrer. Visits from our own site return null (not a new visit). */
export function sourceOf(referrer: unknown, ownHost: string): string | null {
  if (typeof referrer !== "string" || !referrer) return "direct";
  let host: string;
  try {
    host = new URL(referrer).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return "direct";
  }
  const own = ownHost.toLowerCase().split(":")[0].replace(/^www\./, "");
  if (host === own || host.endsWith("." + own) || host === "localhost") return null;
  const is = (...names: string[]) => names.some((n) => host === n || host.endsWith("." + n));
  if (is("instagram.com", "ig.me")) return "instagram";
  if (is("tiktok.com")) return "tiktok";
  if (is("facebook.com", "fb.com", "fb.me", "messenger.com")) return "facebook";
  if (is("youtube.com", "youtu.be")) return "youtube";
  if (/(^|\.)google\.[a-z.]+$/.test(host) || is("googleusercontent.com")) return "google";
  if (is("bing.com")) return "bing";
  if (is("duckduckgo.com")) return "duckduckgo";
  if (is("t.co", "x.com", "twitter.com")) return "x";
  if (is("whatsapp.com", "wa.me")) return "whatsapp";
  if (is("linktr.ee")) return "linktree";
  if (is("mail.google.com", "outlook.live.com", "outlook.office.com", "mail.yahoo.com")) return "email";
  return "other";
}

/** Search engines, link previews, uptime checkers and test browsers aren't visitors. */
export function isBot(userAgent: string | null): boolean {
  if (!userAgent || userAgent.length < 20) return true;
  return /bot|crawl|spider|slurp|preview|facebookexternalhit|embedly|headless|lighthouse|pingdom|uptime|monitor|curl|wget|python|axios|node-fetch|go-http|java\/|httpclient|scrapy|phantom|selenium|puppeteer|playwright/i.test(
    userAgent,
  );
}
