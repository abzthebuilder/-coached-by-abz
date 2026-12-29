"use client";
import { useOptimistic, useTransition } from "react";
import { setReminderAction } from "@/app/actions/client";
import { cx } from "@/lib/cx";

type Kind = "evening" | "training";

/** On/off switches for the client's phone reminders. Saves as soon as one is flipped. */
export function ReminderSwitches({ evening, training }: { evening: boolean; training: boolean }) {
  const [, start] = useTransition();
  const [state, set] = useOptimistic({ evening, training }, (s, [k, v]: [Kind, boolean]) => ({ ...s, [k]: v }));
  const flip = (k: Kind) =>
    start(async () => {
      set([k, !state[k]]);
      await setReminderAction(k, !state[k]);
    });
  const rows: [Kind, string, string][] = [
    ["evening", "Evening reminder", "At 8pm, if today's steps or food aren't logged yet."],
    ["training", "Training nudge", "When the workouts left this week need today to fit them in."],
  ];
  return (
    <ul className="mt-4 divide-y divide-line/60 border-t border-line/60">
      {rows.map(([k, label, hint]) => (
        <li key={k} className="flex items-center justify-between gap-4 py-3">
          <div className="min-w-0">
            <div id={`rem-${k}`} className="font-semibold">
              {label}
            </div>
            <p className="text-sm text-mute">{hint}</p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={state[k]}
            aria-labelledby={`rem-${k}`}
            onClick={() => flip(k)}
            className="flex min-h-11 shrink-0 items-center px-1"
          >
            <span className={cx("relative h-7 w-12 rounded-full transition-colors", state[k] ? "bg-gold" : "bg-char-3")}>
              <span
                className={cx(
                  "absolute top-1 left-1 h-5 w-5 rounded-full shadow transition-transform motion-reduce:transition-none",
                  state[k] ? "translate-x-5 bg-ink" : "bg-mute",
                )}
              />
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
