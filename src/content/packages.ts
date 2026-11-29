// Your coaching packages. Only used on coach pages to see which package an applicant's budget fits:
// prices are never shown on the public site. Edit here if your prices change.
import { BUDGET } from "./apply";

export const PACKAGES = [
  { key: "foundation", name: "Foundation", months: 3, price: 799 },
  { key: "transformation", name: "Transformation", months: 6, price: 1499 },
  { key: "elite", name: "Elite", months: 12, price: 2499 },
] as const;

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
