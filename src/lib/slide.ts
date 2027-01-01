/**
 * Which way a page change in the client app should slide: "forward" (new page comes in from the
 * right) or "back" (from the left). Sections follow the tab and menu order, so a tab to the right
 * slides in from the right; within a section, going deeper is forward and going up is back.
 */
export type Slide = "forward" | "back";

export const CLIENT_SECTIONS = [
  "/app",
  "/app/training",
  "/app/nutrition",
  "/app/progress",
  "/app/check-ins",
  "/app/messages",
  "/app/community",
  "/app/account",
];

function sectionOf(sections: string[], path: string) {
  let best = -1;
  let len = -1;
  sections.forEach((s, i) => {
    if ((path === s || path.startsWith(`${s}/`)) && s.length > len) {
      best = i;
      len = s.length;
    }
  });
  return best;
}

export function slideDirection(sections: string[], from: string, to: string): Slide {
  const a = sectionOf(sections, from);
  const b = sectionOf(sections, to);
  if (a !== b && a >= 0 && b >= 0) return b > a ? "forward" : "back";
  return from.startsWith(`${to}/`) ? "back" : "forward";
}
