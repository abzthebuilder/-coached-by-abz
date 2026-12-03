// Your prices. Only used on coach pages (Leads), to see which programme an applicant's budget fits:
// prices are never shown on the public site. Edit here if your prices change.
import { BUDGET } from "./apply";
import { PROGRAMS, programByKey } from "./programs";

const PRICES: Record<string, number> = { foundation: 799, transformation: 1499, elite: 2499 };

export const PACKAGES = PROGRAMS.map((p) => ({ key: p.key, name: p.name, months: p.months, price: PRICES[p.key] }));

export const gbp = (n: number) => `£${n.toLocaleString("en-GB")}`;

/** Klarna "pay in 3": three equal payments, e.g. £799 → "3 × £266.33". */
export const payIn3 = (price: number) =>
  `3 × £${(Math.round((price * 100) / 3) / 100).toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export type BudgetFit = { below: boolean; label: string; klarna?: string };

/** Which packages an applicant's budget (a BUDGET key) could cover. Null if they didn't say. */
export function budgetFit(budgetKey: string): BudgetFit | null {
  const option = BUDGET.find((b) => b.key === budgetKey);
  if (!option) return null;
  const fits = PACKAGES.filter((p) => p.price <= option.max);
  const cheapest = PACKAGES[0];
  if (fits.length === 0) return { below: true, label: `Below your prices (from ${gbp(cheapest.price)})` };
  const top = fits[fits.length - 1];
  return {
    below: false,
    label: fits.length === 1 ? `Fits ${top.name} (${gbp(top.price)})` : `Fits up to ${top.name} (${gbp(top.price)})`,
    klarna: `or ${payIn3(top.price)} with Klarna`,
  };
}

/** The price of the programme they asked for, and a warning if their budget doesn't reach it. */
export function programFit(programKey: string, budgetKey: string): { price: string; warning?: string } | null {
  const p = programByKey(programKey);
  if (!p) return null;
  const pack = PACKAGES.find((x) => x.key === p.key)!;
  const option = BUDGET.find((b) => b.key === budgetKey);
  return {
    price: `${gbp(pack.price)} · or ${payIn3(pack.price)} with Klarna`,
    warning: option && option.max < pack.price ? `Their budget (${option.label}) is below ${p.name}.` : undefined,
  };
}
