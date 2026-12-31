"use client";
import { useOptimistic, startTransition } from "react";
import { toggleTaskAction } from "@/app/actions/client";
import { useKeepAction } from "./form";
import { cx } from "@/lib/cx";
import { Check } from "./icons";

/** One of the client's tasks on Today: tap to tick. Shows the streak for daily and weekly tasks. */
export function TaskItem({
  id,
  title,
  notes,
  when,
  overdue,
  done,
  streak,
  unit,
}: {
  id: string;
  title: string;
  notes: string;
  when: string;
  overdue: boolean;
  done: boolean;
  streak: number;
  unit: "day" | "week" | null;
}) {
  const { onSubmit, pending } = useKeepAction(toggleTaskAction);
  // Tick straight away; the server confirms a moment later.
  const [shown, setShown] = useOptimistic(done);
  return (
    <form
      onSubmit={(e) => {
        startTransition(() => setShown(!shown));
        onSubmit(e);
      }}
    >
      <input type="hidden" name="taskId" value={id} />
      <button
        disabled={pending}
        className={cx(
          "flex min-h-14 w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left",
          shown ? "border-gold/40 bg-gold/5" : "border-line bg-char-2",
        )}
        aria-pressed={shown}
      >
        <span
          className={cx(
            "flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2 transition-colors",
            shown ? "border-gold bg-gold text-ink" : "border-faint",
          )}
          aria-hidden
        >
          {shown && <Check size={15} />}
        </span>
        <span className="min-w-0 flex-1">
          <span className={cx("block font-semibold [overflow-wrap:anywhere]", shown && "text-mute line-through")}>{title}</span>
          {notes && <span className="block text-xs text-mute [overflow-wrap:anywhere]">{notes}</span>}
          {when && <span className={cx("mt-0.5 block text-xs", overdue && !shown ? "font-semibold text-warn" : "text-faint")}>{when}</span>}
        </span>
        {unit && streak >= 2 && (
          <span className="flex shrink-0 items-center gap-1 rounded-full bg-gold/10 px-2.5 py-1 text-xs font-semibold text-gold" title={`${streak} ${unit}s in a row`}>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
              <path d="M12 3c1 3.5 5 5.5 5 10a5 5 0 0 1-10 0c0-2.5 1.5-4 2.5-5 .3 1.6 1 2.6 2 3 0-3 .5-5.5.5-8Z" />
            </svg>
            <span>
              {streak}
              <span className="sr-only"> {unit}s in a row</span>
            </span>
          </span>
        )}
      </button>
    </form>
  );
}
