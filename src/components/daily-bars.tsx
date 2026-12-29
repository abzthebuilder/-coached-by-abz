"use client";
import { useState } from "react";
import { cx } from "@/lib/cx";

const label = (day: string) => new Date(day + "T12:00:00Z").toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
const short = (day: string) => new Date(day + "T12:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

/**
 * Views per day as thin gold columns. Hover (or tap) a day for its number. The same numbers are in the
 * table underneath, which is what screen readers use.
 */
export function DailyBars({ days, unit = "views" }: { days: { day: string; views: number }[]; unit?: string }) {
  const [active, setActive] = useState<number | null>(null);
  const max = Math.max(1, ...days.map((d) => d.views));
  const shown = active ?? null;
  return (
    <div>
      <div className="relative" aria-hidden>
        <div className="mb-1 flex justify-between text-xs text-faint tabular-nums">
          <span>{max.toLocaleString("en-GB")}</span>
        </div>
        <div className="relative h-40 border-b border-line" onPointerLeave={() => setActive(null)}>
          <div className="absolute inset-x-0 top-0 border-t border-line/50" />
          <div className="flex h-full items-end gap-[2px]">
            {days.map((d, i) => (
              <div
                key={d.day}
                className="flex h-full flex-1 cursor-default items-end"
                onPointerEnter={() => setActive(i)}
                onPointerDown={() => setActive(i)}
              >
                <div
                  className={cx("w-full rounded-t-[4px] transition-colors", shown === i ? "bg-bone" : "bg-gold")}
                  style={{ height: d.views ? `max(2px, ${(d.views / max) * 100}%)` : 0 }}
                />
              </div>
            ))}
          </div>
          {shown !== null && (
            <div
              className="pointer-events-none absolute -top-2 z-10 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-lg border border-line bg-ink px-2.5 py-1.5 text-xs shadow-lg"
              style={{ left: `clamp(3.5rem, ${((shown + 0.5) / days.length) * 100}%, calc(100% - 3.5rem))` }}
            >
              <div className="text-mute">{label(days[shown].day)}</div>
              <div className="font-semibold text-bone tabular-nums">
                {days[shown].views.toLocaleString("en-GB")} {days[shown].views === 1 ? unit.replace(/s$/, "") : unit}
              </div>
            </div>
          )}
        </div>
        <div className="mt-1 flex justify-between text-xs text-faint">
          <span>{short(days[0].day)}</span>
          <span>Today</span>
        </div>
      </div>
      <details className="mt-3 text-sm">
        <summary className="inline-flex min-h-11 cursor-pointer items-center text-mute hover:text-bone">Show as a table</summary>
        <table className="mt-2 w-full text-left tabular-nums">
          <caption className="sr-only">Website {unit} per day</caption>
          <thead>
            <tr className="text-xs text-mute">
              <th scope="col" className="py-1 font-semibold">Day</th>
              <th scope="col" className="py-1 text-right font-semibold">{unit[0].toUpperCase() + unit.slice(1)}</th>
            </tr>
          </thead>
          <tbody>
            {[...days].reverse().map((d) => (
              <tr key={d.day} className="border-t border-line/50">
                <td className="py-1">{label(d.day)}</td>
                <td className="py-1 text-right">{d.views.toLocaleString("en-GB")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
