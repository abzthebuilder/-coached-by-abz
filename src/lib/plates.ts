/** Plates found in most UK gyms, heaviest first (kg). */
export const PLATES = [25, 20, 15, 10, 5, 2.5, 1.25] as const;

export type Loading = { perSide: number[]; total: number; exact: boolean };

const r2 = (n: number) => Math.round(n * 100) / 100;

/**
 * Which plates go on each side of the bar to make `target` kg.
 * If it can't be made exactly, gives the nearest load below it. Null if lighter than the bar.
 */
export function platesFor(target: number, bar = 20, plates: readonly number[] = PLATES): Loading | null {
  if (!Number.isFinite(target) || target < bar) return null;
  let side = r2((target - bar) / 2);
  const perSide: number[] = [];
  for (const p of plates) {
    while (side >= p - 1e-9) {
      perSide.push(p);
      side = r2(side - p);
    }
  }
  const total = r2(bar + 2 * perSide.reduce((a, b) => a + b, 0));
  return { perSide, total, exact: Math.abs(total - target) < 1e-6 };
}

/** "20 + 20 + 1.25" → grouped as "2×20 + 1.25". */
export function describePlates(perSide: number[]): string {
  if (perSide.length === 0) return "No plates";
  const groups: [number, number][] = [];
  for (const p of perSide) {
    const last = groups[groups.length - 1];
    if (last && last[0] === p) last[1]++;
    else groups.push([p, 1]);
  }
  return groups.map(([p, n]) => (n > 1 ? `${n}×${p}` : String(p))).join(" + ");
}
