"use client";
import { useCallback, useState, type ComponentProps } from "react";
import { EnergyCalculator, type MacroPick } from "./energy-calculator";
import { MacroCalculator } from "./macro-calculator";
import { Card, CardTitle } from "./ui";

/** Coach-only: the maintenance & goal calculator, which can fill in the macro calculator below it. */
export function NutritionPlanner({
  energy,
  macro,
}: {
  energy: Omit<ComponentProps<typeof EnergyCalculator>, "onUse">;
  macro: Omit<ComponentProps<typeof MacroCalculator>, "prefill">;
}) {
  const [prefill, setPrefill] = useState<MacroPick | null>(null);
  const onUse = useCallback((v: MacroPick) => {
    setPrefill({ ...v });
    requestAnimationFrame(() => {
      const el = document.getElementById("macro-calculator");
      if (!el) return;
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
      el.focus({ preventScroll: true });
    });
  }, []);

  return (
    <div className="space-y-4">
      <Card>
        <CardTitle eyebrow="Coach only" title="Maintenance & goal" />
        <EnergyCalculator {...energy} onUse={onUse} />
      </Card>
      <Card id="macro-calculator" tabIndex={-1} className="scroll-mt-4 outline-none">
        <CardTitle eyebrow="Coach only" title="Macro calculator" />
        <MacroCalculator {...macro} prefill={prefill} />
      </Card>
    </div>
  );
}
