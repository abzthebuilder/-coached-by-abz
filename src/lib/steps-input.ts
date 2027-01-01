// Reads a step count sent by an Apple Shortcut. Health values arrive in different shapes:
// 8421, "8421", "8,421", "8421.0", "8 421 steps", or one number per line if they weren't grouped by day.

export const MAX_STEPS = 150000;

export function parseSteps(raw: unknown): number | null {
  if (typeof raw === "number") return Number.isFinite(raw) && raw >= 0 && raw <= MAX_STEPS ? Math.round(raw) : null;
  if (Array.isArray(raw)) {
    const parts = raw.map(parseSteps);
    if (!parts.length || parts.some((p) => p === null)) return null;
    const sum = (parts as number[]).reduce((a, b) => a + b, 0);
    return sum <= MAX_STEPS ? sum : null;
  }
  if (typeof raw !== "string") return null;
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (!lines.length || lines.length > 2000) return null;
  let total = 0;
  for (const line of lines) {
    // Thousands separators (8,421 or 8 421 or 8.421 written UK/EU style) then an optional decimal part.
    const m = line.replace(/(\d)[,\s.](?=\d{3}(\D|$))/g, "$1").match(/^(\d+)(?:[.,]\d+)?(?:\s*(steps?|count))?$/i);
    if (!m) return null;
    total += Number(m[1]);
  }
  return total <= MAX_STEPS ? total : null;
}
