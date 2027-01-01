// Your coaching programmes as shown on the website. No prices here: they're kept in packages.ts,
// which only coach pages use. Edit the wording here.

export type Program = {
  key: "transformation" | "elite";
  name: string;
  months: number;
  badge?: string;
  /** "Everything in …, plus:" */
  includes?: string;
  features: string[];
};

export const PROGRAMS: Program[] = [
  {
    key: "transformation",
    name: "Transformation",
    months: 6,
    badge: "Most popular",
    features: [
      "Personalised training programme",
      "Personalised calorie & protein targets",
      "Weekly progress check-ins",
      "1 private 1:1 coaching call every week",
      "Individual technique reviews",
      "Nutrition & lifestyle coaching",
      "Progress tracking & adjustments",
      "Advanced progression planning",
      "Habit & mindset support",
      "Exercise demonstration resources",
      "24/7 messaging access",
    ],
  },
  {
    key: "elite",
    name: "Elite",
    months: 12,
    badge: "Best results package",
    includes: "Transformation",
    features: [
      "Priority messaging access",
      "Advanced coaching support",
      "Detailed monthly reviews",
      "Extra resources & tools",
      "Long-term progression planning",
    ],
  },
];

/** Programmes you no longer offer, so older applications still show what was asked for. */
const RETIRED: Record<string, string> = { foundation: "Foundation" };

/** Answers to "Which programme are you interested in?" on the application form. */
export const PROGRAM_CHOICES = [
  ...PROGRAMS.map((p) => ({ key: p.key as string, label: `ABZ ${p.name} · ${p.months} months` })),
  { key: "unsure", label: "Not sure yet, help me choose" },
] as const;

export const programByKey = (key: string | undefined | null) => PROGRAMS.find((p) => p.key === key) ?? null;

/** Short name for the coach's lead list, including programmes no longer offered. */
export function programShortName(key: string | undefined | null): string | null {
  if (!key) return null;
  const p = programByKey(key);
  if (p) return p.name;
  return RETIRED[key] ? `${RETIRED[key]} (no longer offered)` : null;
}

export function programName(key: string) {
  if (key === "unsure") return "Not sure yet";
  const short = programShortName(key);
  return short ? `ABZ ${short}` : "";
}
