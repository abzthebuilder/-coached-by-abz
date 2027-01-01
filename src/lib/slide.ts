/**
 * Which way a page change in the client app or coach dashboard should slide: "forward" (new page
 * comes in from the right) or "back" (from the left). Sections follow the tab order (then the menu's
 * extras), so a tab to the right slides in from the right; within a section, going deeper is
 * forward and going up is back. A section can cover several addresses (Clients is /coach and
 * /coach/clients/...).
 */
export type Slide = "forward" | "back";

type Section = string | string[];

export const CLIENT_SECTIONS: Section[] = [
  "/app",
  "/app/training",
  "/app/nutrition",
  "/app/progress",
  "/app/check-ins",
  "/app/messages",
  "/app/community",
  "/app/account",
];

export const COACH_SECTIONS: Section[] = [
  ["/coach", "/coach/clients"],
  "/coach/leads",
  "/coach/check-ins",
  "/coach/templates",
  "/coach/settings",
  "/coach/messages",
  "/coach/community",
  "/coach/stats",
];

function sectionOf(sections: Section[], path: string) {
  let best = -1;
  let len = -1;
  sections.forEach((entry, i) => {
    for (const s of typeof entry === "string" ? [entry] : entry) {
      if ((path === s || path.startsWith(`${s}/`)) && s.length > len) {
        best = i;
        len = s.length;
      }
    }
  });
  return best;
}

export function slideDirection(sections: Section[], from: string, to: string): Slide {
  const a = sectionOf(sections, from);
  const b = sectionOf(sections, to);
  if (a !== b && a >= 0 && b >= 0) return b > a ? "forward" : "back";
  return from.startsWith(`${to}/`) ? "back" : "forward";
}
