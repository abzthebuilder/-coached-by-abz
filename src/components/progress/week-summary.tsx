import type { WeekSummary as WS } from "@/lib/metrics";
import { cx, fmtNum } from "@/components/ui";
import { CountUp } from "@/components/motion/count-up";
import { Ring } from "@/components/motion/ring";

type Tone = "good" | "bad" | "neutral";

function Delta({ delta, digits = 0, unit = "", tone }: { delta: number | null; digits?: number; unit?: string; tone: Tone }) {
  if (delta === null) return <div className="text-xs text-faint">No data last week</div>;
  const r = Math.round(delta * 10 ** digits) / 10 ** digits;
  const sign = r > 0 ? "+" : r < 0 ? "−" : "±";
  return (
    <div className={cx("text-xs font-semibold", tone === "good" ? "text-gold" : tone === "bad" ? "text-warn" : "text-mute")}>
      {sign}
      {fmtNum(Math.abs(r), digits)}
      {unit} vs last week
    </div>
  );
}

const upGood = (d: number | null): Tone => (d === null || d === 0 ? "neutral" : d > 0 ? "good" : "bad");

export function WeekSummary({ w, goal }: { w: WS; goal: "FAT_LOSS" | "MUSCLE_GAIN" | "RECOMP" | "STRENGTH" }) {
  const weightTone: Tone =
    w.weight.delta === null || Math.abs(w.weight.delta) < 0.05
      ? "neutral"
      : goal === "FAT_LOSS"
        ? w.weight.delta < 0 ? "good" : "bad"
        : goal === "MUSCLE_GAIN"
          ? w.weight.delta > 0 ? "good" : "bad"
          : "neutral";
  const dayLabel = w.days === 1 ? "Monday only" : `Mon–${["", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"][w.days]}`;
  const cards = [
    { label: "Avg weight", unit: "kg", m: w.weight, digits: 1, dUnit: "kg", tone: weightTone },
    { label: "Avg calories", unit: "kcal", m: w.calories, digits: 0, dUnit: "", tone: "neutral" as Tone },
    { label: "Avg protein", unit: "g", m: w.protein, digits: 0, dUnit: "g", tone: upGood(w.protein.delta) },
    { label: "Avg steps", unit: "", m: w.steps, digits: 0, dUnit: "", tone: upGood(w.steps.delta) },
  ];
  const wDelta = w.workouts.done - w.workouts.lastWeekDone;
  return (
    <section aria-labelledby="week-heading" className="rounded-2xl border border-line/70 bg-char p-4 sm:p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
        <h2 id="week-heading" className="font-display text-2xl uppercase">This week so far</h2>
        <span className="text-xs text-mute">{dayLabel} vs same days last week</span>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-5">
        <div className="col-span-2 flex items-center justify-between gap-3 rounded-xl border-l-4 border-gold bg-char-2 p-3 sm:col-span-1">
          <div>
            <div className="text-xs text-mute">Workouts</div>
            <div className="font-display tabular text-5xl leading-none">
              <CountUp value={w.workouts.done} />
              <span className="text-2xl text-mute">/{w.workouts.assigned}</span>
            </div>
            <div className={cx("mt-1 text-xs font-semibold", wDelta > 0 ? "text-gold" : wDelta < 0 ? "text-warn" : "text-mute")}>
              {wDelta === 0 ? "Same as" : `${wDelta > 0 ? "+" : "−"}${Math.abs(wDelta)} vs`} last week
            </div>
          </div>
          {w.workouts.assigned > 0 && (
            <Ring value={w.workouts.done} max={w.workouts.assigned} size={64} stroke={6} className="sm:hidden">
              <span className="text-xs font-semibold text-mute">{Math.min(100, Math.round((w.workouts.done / w.workouts.assigned) * 100))}%</span>
            </Ring>
          )}
        </div>
        {cards.map((c) => (
          <div key={c.label} className="rounded-xl bg-char-2 p-3">
            <div className="text-xs text-mute">{c.label}</div>
            <div className="font-display tabular text-3xl leading-tight">
              {c.m.thisWeek !== null ? <CountUp value={c.m.thisWeek} digits={c.digits} /> : fmtNum(null)}
              {c.m.thisWeek !== null && c.unit && <span className="ml-0.5 text-base text-mute">{c.unit}</span>}
            </div>
            {c.m.thisWeek === null ? (
              <div className="text-xs text-faint">Nothing logged yet</div>
            ) : (
              <Delta delta={c.m.delta} digits={c.digits} unit={c.dUnit} tone={c.tone} />
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
