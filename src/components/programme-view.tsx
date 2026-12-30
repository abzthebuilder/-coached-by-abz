"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { fmtDay } from "@/lib/dates";
import {
  blockIndexForWeek,
  blockLabel,
  blockSpan,
  DAYS,
  doneInWeek,
  nextSlot,
  programmeNow,
  slots,
  weekRange,
  workoutsOnDay,
  type ProgLog,
} from "@/lib/programme";
import { ButtonLink, cx } from "./ui";
import { Check } from "./icons";

type Ex = { id: string; name: string; sets: number; reps: string; notes: string };
type W = { id: string; name: string; focus: string; notes: string; days: number[]; exercises: Ex[] };
type B = { id: string; name: string; weeks: number; workouts: W[] };
type Day = number | "any";

const ANY = "any" as const;

/** Scrolls a sideways row so its selected button is in view, without moving the page. */
function useCentred(dep: unknown) {
  const row = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const r = row.current;
    const sel = r?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!r || !sel || r.scrollWidth <= r.clientWidth) return;
    const box = r.getBoundingClientRect();
    const b = sel.getBoundingClientRect();
    r.scrollLeft += b.left - box.left - (box.width - b.width) / 2;
  }, [dep]);
  return row;
}

/** The client's programme: pick a block, a week and a day to see that session. Opens on today's. */
export function ProgrammeView({ startDay, today, blocks, logs }: { startDay: string; today: string; blocks: B[]; logs: ProgLog[] }) {
  const now = programmeNow({ startDay, blocks }, today);

  // Weeks shown under a block. After the plan ends, the last block also shows the week they're in now.
  const weeksOf = (i: number) => {
    const { first, last } = blockSpan(blocks, i);
    const ws = Array.from({ length: last - first + 1 }, (_, k) => first + k);
    return now.finished && i === blocks.length - 1 ? [...ws, now.week] : ws;
  };
  const firstDayOf = (b: B, week: number): Day => {
    const s = nextSlot(b, logs, startDay, week) ?? slots(b)[0];
    return s ? s.day : b.workouts.some((w) => w.days.length === 0) ? ANY : 1;
  };

  const [bi, setBi] = useState(now.blockIndex);
  const [week, setWeek] = useState(now.week);
  const [day, setDay] = useState<Day>(() => firstDayOf(blocks[now.blockIndex], now.week));

  const block = blocks[bi];
  const blockRow = useCentred(bi);
  const weekRow = useCentred(`${bi}:${week}`);
  const done = useMemo(() => doneInWeek(block, logs, startDay, week), [block, logs, startDay, week]);
  const optional = block.workouts.filter((w) => w.days.length === 0);
  const shown = day === ANY ? optional : workoutsOnDay(block, day);
  const range = weekRange(startDay, week);
  const isNow = week === now.week;
  const isPast = week < now.week;
  const keyFor = (w: W) => `${w.id}:${day === ANY ? "any" : day}`;

  const weekComplete = (w: number) => {
    const b = blocks[blockIndexForWeek(blocks, w)];
    const n = slots(b).length;
    return n > 0 && doneInWeek(b, logs, startDay, w).size >= n;
  };

  const pickBlock = (i: number) => {
    const ws = weeksOf(i);
    const w = ws.includes(now.week) ? now.week : ws[0];
    setBi(i);
    setWeek(w);
    setDay(firstDayOf(blocks[i], w));
  };

  const pct = now.total ? Math.min(100, (Math.min(now.week, now.total) / now.total) * 100) : 0;

  return (
    <div className="space-y-4">
      {/* Where they are in the plan */}
      <div className="rounded-2xl border border-line/70 bg-char p-4">
        <div className="flex items-baseline justify-between gap-3">
          <span className="eyebrow">{blockLabel(now.blockIndex, blocks[now.blockIndex].name)}</span>
          <span className="tabular shrink-0 font-display text-lg uppercase">
            {now.finished ? "Complete" : `Week ${now.week} of ${now.total}`}
          </span>
        </div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-char-3" aria-hidden>
          <div className="h-full rounded-full bg-gold" style={{ width: `${pct}%` }} />
        </div>
        {!now.started && <p className="mt-2 text-sm text-mute">Starts {fmtDay(startDay, { weekday: true })}. You can look ahead now.</p>}
        {now.finished && <p className="mt-2 text-sm text-mute">You&apos;ve finished the plan. Keep going with the last block until your coach sets your next one.</p>}
      </div>

      {blocks.length > 1 && (
        <div ref={blockRow} role="group" aria-label="Blocks" className="-mx-4 flex snap-x scroll-px-4 gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [mask-image:linear-gradient(to_right,transparent,black_16px,black_calc(100%-28px),transparent)]">
          {blocks.map((b, i) => (
            <button
              key={b.id}
              type="button"
              aria-pressed={i === bi}
              onClick={() => pickBlock(i)}
              className={cx(
                "press flex min-h-16 w-36 shrink-0 snap-start flex-col justify-center rounded-xl border px-3 py-2 text-left",
                i === bi ? "border-gold bg-gold text-ink" : "border-line bg-char text-bone",
              )}
            >
              <span className={cx("text-xs font-semibold uppercase tracking-[0.16em]", i === bi ? "text-ink/70" : "text-gold")}>
                Block {i + 1}
                {i === now.blockIndex && !now.finished ? " · Now" : ""}
              </span>
              <span className="font-display text-base uppercase leading-tight [overflow-wrap:anywhere]">{b.name || `Block ${i + 1}`}</span>
            </button>
          ))}
        </div>
      )}

      {/* Weeks */}
      <div>
        <div ref={weekRow} role="group" aria-label="Weeks" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [mask-image:linear-gradient(to_right,transparent,black_16px,black_calc(100%-28px),transparent)]">
          {weeksOf(bi).map((w) => {
            const sel = w === week;
            const complete = weekComplete(w);
            return (
              <button
                key={w}
                type="button"
                aria-pressed={sel}
                onClick={() => setWeek(w)}
                className={cx(
                  "press relative flex h-16 w-14 shrink-0 flex-col items-center justify-center rounded-xl border",
                  sel ? "border-gold bg-gold text-ink" : w === now.week ? "border-gold/70 bg-char text-bone" : "border-line bg-char text-bone",
                  !sel && w > now.week && "text-mute",
                )}
              >
                {/* Read out as "Week 5 Now" / "Week 5 Done" / "Week 5": the same words as on the button. */}
                <span className="tabular font-display text-2xl leading-none">
                  <span className="sr-only">Week </span>
                  {w}
                </span>
                <span className={cx("mt-1 text-xs font-semibold uppercase tracking-wider", sel ? "text-ink/70" : "text-mute")}>
                  {w === now.week ? "Now" : complete ? "Done" : <span aria-hidden>Wk</span>}
                </span>
                {w === now.week && complete && <span className="sr-only">, done</span>}
                {complete && <Check size={12} className={cx("absolute right-1 top-1", sel ? "text-ink" : "text-gold")} />}
              </button>
            );
          })}
        </div>
        <p className="mt-2 text-sm text-mute">
          Week {week}: {fmtDay(range.from, { weekday: true })} to {fmtDay(range.to, { weekday: true })}
        </p>
      </div>

      {/* Days */}
      <div role="group" aria-label="Days" className="grid grid-cols-3 gap-2">
        {DAYS.map((d) => {
          const ws = workoutsOnDay(block, d);
          const rest = ws.length === 0;
          const dayDone = !rest && ws.every((w) => done.has(`${w.id}:${d}`));
          const sel = day === d;
          return (
            <button
              key={d}
              type="button"
              aria-pressed={sel}
              onClick={() => setDay(d)}
              className={cx(
                "press relative flex min-h-16 flex-col justify-center rounded-xl border px-2.5 py-2 text-left",
                sel ? "border-gold bg-gold text-ink" : rest ? "border-line/60 bg-ink text-faint" : "border-line bg-char text-bone",
              )}
            >
              <span className={cx("text-xs font-semibold uppercase tracking-[0.14em]", sel ? "text-ink/70" : rest ? "text-faint" : "text-gold")}>Day {d}</span>
              <span className="font-display text-[15px] uppercase leading-tight [hyphens:auto] [overflow-wrap:anywhere]">
                {rest ? "Rest" : ws.map((w) => w.name).join(" + ")}
              </span>
              {dayDone && (
                <span className={cx("absolute right-1.5 top-1.5", sel ? "text-ink" : "text-gold")} role="img" aria-label="done">
                  <Check size={13} />
                </span>
              )}
            </button>
          );
        })}
        {optional.length > 0 && (
          <button
            type="button"
            aria-pressed={day === ANY}
            onClick={() => setDay(ANY)}
            className={cx(
              "press relative flex min-h-16 flex-col justify-center rounded-xl border border-dashed px-2.5 py-2 text-left",
              day === ANY ? "border-gold bg-gold text-ink" : "border-gold/60 bg-char text-bone",
            )}
          >
            <span className={cx("text-xs font-semibold uppercase tracking-[0.14em]", day === ANY ? "text-ink/70" : "text-gold")}>Any day</span>
            <span className="font-display text-[15px] uppercase leading-tight">Optional</span>
            {optional.every((w) => done.has(`${w.id}:any`)) && (
              <span className={cx("absolute right-1.5 top-1.5", day === ANY ? "text-ink" : "text-gold")} role="img" aria-label="done">
                <Check size={13} />
              </span>
            )}
          </button>
        )}
      </div>

      {/* The session */}
      <section aria-live="polite" className="rounded-2xl border border-line/70 bg-char p-4 sm:p-5">
        <div className="eyebrow">
          {blockLabel(bi, block.name)} · Week {week} · {day === ANY ? "Any day" : `Day ${day}`}
        </div>
        {shown.length === 0 ? (
          <>
            <h2 className="mt-1 font-display text-4xl uppercase leading-none">Rest</h2>
            <p className="mt-2 text-sm text-mute">Recovery day. Get your steps in, eat well and sleep. You come back stronger.</p>
          </>
        ) : (
          shown.map((w, wi) => {
            const isDone = done.has(keyFor(w));
            return (
              <div key={w.id} className={cx(wi > 0 && "mt-6 border-t border-line/60 pt-5")}>
                <div className="mt-1 flex items-start justify-between gap-3">
                  <h2 className="min-w-0 font-display text-4xl uppercase leading-none [overflow-wrap:anywhere]">{w.name}</h2>
                  {isDone && <span className="mt-1 inline-flex shrink-0 items-center gap-1 rounded-full bg-gold/15 px-2.5 py-1 text-xs font-semibold text-gold">Done <Check size={12} /></span>}
                </div>
                {w.focus && <p className="mt-1.5 text-mute">{w.focus}</p>}
                {w.notes && <p className="mt-3 whitespace-pre-line rounded-xl bg-char-2 p-3 text-sm text-mute">{w.notes}</p>}
                <ol className="mt-2 divide-y divide-line/60">
                  {w.exercises.map((e, i) => (
                    <li key={e.id} className="py-3">
                      <div className="flex items-baseline justify-between gap-3">
                        <span className="min-w-0 font-semibold [overflow-wrap:anywhere]">
                          <span className="mr-2 text-faint">{i + 1}</span>
                          {e.name}
                        </span>
                        <span className="tabular shrink-0 font-display text-lg text-gold">
                          {e.sets} × {e.reps}
                        </span>
                      </div>
                      {e.notes && <p className="mt-1 text-sm text-mute">{e.notes}</p>}
                    </li>
                  ))}
                  {w.exercises.length === 0 && <li className="py-3 text-sm text-mute">Your coach is still adding the exercises.</li>}
                </ol>
                {isNow ? (
                  <ButtonLink href={`/app/training/log/${w.id}`} variant={isDone ? "ghost" : "gold"} className="mt-3 w-full">
                    {isDone ? `Log ${w.name} again` : `Log ${w.name}`}
                  </ButtonLink>
                ) : isPast ? (
                  <p className="mt-3 text-sm text-mute">{isDone ? "Done that week." : "Not logged that week."}</p>
                ) : (
                  <p className="mt-3 text-sm text-mute">Week {week} starts {fmtDay(range.from, { weekday: true })}.</p>
                )}
              </div>
            );
          })
        )}
      </section>
    </div>
  );
}
