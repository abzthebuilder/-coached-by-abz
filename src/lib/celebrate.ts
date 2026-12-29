/** A moment worth marking: shown once as a small gold toast after the client logs something. */
export type Celebration = {
  kind: "pr" | "week" | "steps" | "streak";
  title: string;
  detail: string;
  action?: { href: string; label: string };
};
