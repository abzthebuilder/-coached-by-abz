import Link from "next/link";
import { LogStepsSheet } from "./log-steps-sheet";
import { ICON_PATHS, PathIcon } from "./icons";

const tile =
  "press flex min-h-[76px] w-full min-w-0 flex-col items-center justify-center gap-1.5 rounded-2xl border border-line/70 bg-char px-1 py-2 text-center text-[13px] font-semibold leading-tight active:bg-char-3";

/** Four small one-tap tiles on Today. The visible word is short; the full action is read out ("Log Steps"). */
export function QuickActions({ workoutHref, foodHref, today, stepsToday }: { workoutHref: string; foodHref: string; today: string; stepsToday: number | null }) {
  const icon = (d: string) => <PathIcon d={d} size={24} className="text-gold" />;
  return (
    <section aria-labelledby="quick-log">
      <h2 id="quick-log" className="eyebrow mb-2">
        Quick log
      </h2>
      <div className="grid grid-cols-4 gap-2">
        <Link href={workoutHref} className={tile}>
          {icon(ICON_PATHS.workout)}
          <span>
            <span className="sr-only">Log </span>Workout
          </span>
        </Link>
        <Link href={foodHref} className={tile}>
          {icon(ICON_PATHS.food)}
          <span>
            <span className="sr-only">Log </span>Food
          </span>
        </Link>
        <LogStepsSheet
          today={today}
          stepsToday={stepsToday}
          triggerClassName={tile}
          trigger={
            <>
              {icon(ICON_PATHS.steps)}
              <span>
                <span className="sr-only">Log </span>Steps
              </span>
            </>
          }
        />
        <Link href="/app/check-ins/new" className={tile}>
          {icon(ICON_PATHS.checkin)}
          <span>
            <span className="sr-only">Start </span>Check-in
          </span>
        </Link>
      </div>
    </section>
  );
}
