"use client";
import { useId, useState, type PointerEvent } from "react";
import { cx } from "@/lib/cx";

const label = (day: string) => new Date(day + "T12:00:00Z").toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
const short = (day: string) => new Date(day + "T12:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const n = (v: number) => v.toLocaleString("en-GB");

/** One sentence on what the chart shows: the busiest day, and this week against the week before. */
export function summarise(days: { day: string; views: number }[], unit = "views"): string {
  const parts: string[] = [];
  const top = days.reduce((a, b) => (b.views > a.views ? b : a), days[0]);
  if (top && top.views > 0) parts.push(`Busiest day: ${label(top.day)}, ${n(top.views)} ${unit}.`);
  if (days.length >= 14) {
    const sum = (xs: typeof days) => xs.reduce((a, d) => a + d.views, 0);
    const last = sum(days.slice(-7));
    const prev = sum(days.slice(-14, -7));
    const change = prev ? Math.round(((last - prev) / prev) * 100) : null;
    // Big jumps read better as "5× the week before" than "up 400%".
    const vs =
      change === null
        ? "."
        : change === 0
          ? ", the same as the week before."
          : last >= prev * 3
            ? `, ${n(Math.round(last / prev))}× the week before.`
            : `, ${change > 0 ? "up" : "down"} ${Math.abs(change)}% on the week before.`;
    parts.push(`Last 7 days: ${n(last)} ${unit}${vs}`);
  }
  return parts.join(" ");
}

/**
 * Views per day as thin gold columns. Point at, tap, or slide a finger across the chart to read a day; with the
 * keyboard, focus the chart and use the arrow keys. The same numbers are in the table underneath.
 */
export function DailyBars({ days, unit = "views" }: { days: { day: string; views: number }[]; unit?: string }) {
  const [active, setActive] = useState<number | null>(null);
  const [byKey, setByKey] = useState(false);
  const id = useId();
  const max = Math.max(1, ...days.map((d) => d.views));
  const one = unit.replace(/s$/, "");
  const said = (i: number) => `${label(days[i].day)}: ${n(days[i].views)} ${days[i].views === 1 ? one : unit}`;

  // The whole chart is the touch area: the day under the finger (or mouse) is the one shown.
  const pick = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    setByKey(false);
    setActive(Math.min(days.length - 1, Math.max(0, Math.floor(((e.clientX - r.left) / r.width) * days.length))));
  };
  const key = (e: React.KeyboardEvent) => {
    const last = days.length - 1;
    const cur = active ?? last;
    const next = { ArrowLeft: cur - 1, ArrowRight: cur + 1, Home: 0, End: last }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    setByKey(true);
    setActive(Math.min(last, Math.max(0, next)));
  };

  return (
    <div>
      <p id={`${id}-sum`} className="mb-3 text-sm text-mute">
        {summarise(days, unit)}
      </p>
      <div
        tabIndex={0}
        role="group"
        aria-label={`Chart of ${unit} per day. Use the left and right arrow keys to read each day.`}
        aria-describedby={`${id}-sum`}
        onKeyDown={key}
        onFocus={() => (setByKey(true), setActive((a) => a ?? days.length - 1))}
        onBlur={() => setActive(null)}
        className="relative rounded-lg"
      >
        <div className="relative h-[3.25rem]" aria-hidden>
          <span className="absolute bottom-1 left-0 text-xs text-faint tabular-nums">{n(max)}</span>
          {active !== null && (
            <div
              className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 whitespace-nowrap rounded-lg border border-line bg-ink px-2.5 py-1.5 text-xs shadow-lg"
              style={{ left: `clamp(3.5rem, ${((active + 0.5) / days.length) * 100}%, calc(100% - 3.5rem))` }}
            >
              <div className="text-mute">{label(days[active].day)}</div>
              <div className="font-semibold text-bone tabular-nums">
                {n(days[active].views)} {days[active].views === 1 ? one : unit}
              </div>
            </div>
          )}
        </div>
        <div
          className="relative h-40 touch-pan-y border-b border-line"
          aria-hidden
          onPointerDown={pick}
          onPointerMove={pick}
          onPointerLeave={(e) => e.pointerType === "mouse" && setActive(null)}
        >
          <div className="absolute inset-x-0 top-0 border-t border-line/50" />
          <div className="flex h-full items-end gap-[2px]">
            {days.map((d, i) => (
              <div key={d.day} className="flex h-full flex-1 items-end">
                <div
                  className={cx("w-full rounded-t-[4px] transition-colors", active === i ? "bg-bone" : "bg-gold")}
                  style={{ height: d.views ? `max(2px, ${(d.views / max) * 100}%)` : 0 }}
                />
              </div>
            ))}
          </div>
        </div>
        <div className="mt-1 flex justify-between text-xs text-faint" aria-hidden>
          <span>{short(days[0].day)}</span>
          <span>Today</span>
        </div>
        <span role="status" className="sr-only">
          {byKey && active !== null ? said(active) : ""}
        </span>
      </div>
      <details className="mt-3 text-sm">
        <summary className="inline-flex min-h-11 cursor-pointer items-center text-mute hover:text-bone">Show as a table</summary>
        <table className="mt-2 w-full text-left tabular-nums">
          <caption className="sr-only">Website {unit} per day, newest first</caption>
          <thead>
            <tr className="text-xs text-mute">
              <th scope="col" className="py-1 font-semibold">
                Day
              </th>
              <th scope="col" className="py-1 text-right font-semibold">
                {unit[0].toUpperCase() + unit.slice(1)}
              </th>
            </tr>
          </thead>
          <tbody>
            {[...days].reverse().map((d) => (
              <tr key={d.day} className="border-t border-line/50">
                <td className="py-1">{label(d.day)}</td>
                <td className="py-1 text-right">{n(d.views)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
