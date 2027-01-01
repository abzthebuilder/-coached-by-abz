// The brand gold for the few places CSS variables can't reach: the generated images (app icon, launch
// screen, link preview, "Share my week" card) and the emails. Everywhere else uses the --color-gold token
// in globals.css; tests/unit/brand.test.ts keeps the two in step.
export const GOLD = "#c9a44f";

const rgb = [1, 3, 5].map((i) => parseInt(GOLD.slice(i, i + 2), 16)).join(", ");

/** The gold at a given opacity (0–1), for glows and gradients. */
export const goldA = (alpha: number) => `rgba(${rgb}, ${alpha})`;
