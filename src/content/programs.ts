// Your coaching programmes as shown on the website. No prices here: they're kept in packages.ts,
// which only coach pages use. Edit the wording here.

export type Program = {
  key: "foundation" | "transformation" | "elite";
  name: string;
  months: number;
  badge?: string;
  /** "Everything in …, plus:" */
  includes?: string;
  features: string[];
};

export const PROGRAMS: Program[] = [
  {
    key: "foundation",
    name: "Foundation",
    months: 3,
    features: [
      "Personalised training programme",
      "Personalised calorie & protein targets",
      "Nutrition guidance",
      "Monthly progress check-ins",
      "24/7 messaging access",
      "Progress tracking & adjustments",
      "Exercise demonstration resources",
    ],
  },
  {
    key: "transformation",
    name: "Transformation",
    months: 6,
    badge: "Most popular",
    includes: "Foundation",
    features: [
      "Individual technique reviews",
      "Nutrition & lifestyle coaching",
      "Weekly progress check-ins",
      "2 private 1:1 coaching calls per month",
      "Advanced progression planning",
      "Habit & mindset support",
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
      "1 private 1:1 coaching call every week",
      "Extra resources & tools",
      "Long-term progression planning",
    ],
  },
];

/** Answers to "Which programme are you interested in?" on the application form. */
export const PROGRAM_CHOICES = [
  ...PROGRAMS.map((p) => ({ key: p.key as string, label: `ABZ ${p.name} · ${p.months} months` })),
  { key: "unsure", label: "Not sure yet, help me choose" },
] as const;

export const programByKey = (key: string | undefined | null) => PROGRAMS.find((p) => p.key === key) ?? null;

export function programName(key: string) {
  if (key === "unsure") return "Not sure yet";
  const p = programByKey(key);
  return p ? `ABZ ${p.name}` : "";
}
