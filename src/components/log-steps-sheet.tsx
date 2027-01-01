"use client";
import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Sheet } from "./sheet";
import { ActionForm, SubmitButton } from "./form";
import { logDailyAction } from "@/app/actions/client";
import { Field } from "./ui";

/** The "Log steps" sheet, opened from whatever trigger the page gives it. */
export function LogStepsSheet({ today, stepsToday, trigger, triggerClassName }: { today: string; stepsToday: number | null; trigger: ReactNode; triggerClassName: string }) {
  const router = useRouter();
  return (
    <Sheet title="Log steps" triggerClassName={triggerClassName} trigger={trigger}>
      {(close) => (
        <ActionForm
          action={logDailyAction}
          onSuccess={() => {
            router.refresh();
            setTimeout(close, 700);
          }}
          className="space-y-4"
        >
          <Field label="Steps today">
            <input
              className="field font-display text-3xl tabular"
              name="steps"
              type="number"
              inputMode="numeric"
              min={0}
              max={150000}
              defaultValue={stepsToday ?? ""}
              placeholder="e.g. 8500"
              autoFocus
              required
            />
          </Field>
          <Field label="Date">
            <input className="field" type="date" name="day" defaultValue={today} max={today} />
          </Field>
          <SubmitButton className="w-full">Save steps</SubmitButton>
        </ActionForm>
      )}
    </Sheet>
  );
}
