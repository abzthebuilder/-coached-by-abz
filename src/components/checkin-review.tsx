import Link from "next/link";
import type { CheckInReviewData } from "@/lib/checkin-review";
import { diffDays, fmtDay } from "@/lib/dates";
import { CheckInPhotos } from "./checkin-photos";
import { CheckInWeightChart } from "./checkin-weight-chart";
import { Card, cx } from "./ui";

type Goal = "FAT_LOSS" | "MUSCLE_GAIN" | "RECOMP" | "STRENGTH";
const kg = (v: number) => `${v.toLocaleString("en-GB", { maximumFractionDigits: 1 })}`;
const signed = (v: number) => (v === 0 ? "±0" : `${v > 0 ? "+" : "−"}${kg(Math.abs(v))}`);

/** Whether a change is the way their goal wants. Recomp and strength goals don't mind either way. */
function onTrack(d: number | null, goal: Goal): boolean | null {
  if (d === null || Math.abs(d) < 0.05 || goal === "RECOMP" || goal === "STRENGTH") return null;
  return goal === "FAT_LOSS" ? d < 0 : d > 0;
}
const toneCls = (t: boolean | null) => (t === null ? "text-bone" : t ? "text-gold" : "text-warn");
// Said in words as well as colour, so it doesn't rely on telling gold from orange.
const toneWord = (t: boolean | null) => (t === null ? null : t ? "On track" : "Off track");

function Arrow({ href, dir }: { href: string | null; dir: "prev" | "next" }) {
  const label = dir === "prev" ? "Previous check-in" : "Next check-in";
  const icon = (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={dir === "prev" ? "M15 18l-6-6 6-6" : "M9 18l6-6-6-6"} />
    </svg>
  );
  const cls = "inline-flex size-11 items-center justify-center rounded-full border";
  // With nowhere to go, the arrow stays (so the pair doesn't jump about) but is dimmed and isn't a link.
  return href ? (
    <Link href={href} aria-label={label} title={label} className={cx(cls, "press border-line text-bone hover:border-gold/60")}>
      {icon}
    </Link>
  ) : (
    <span aria-hidden className={cx(cls, "border-line/40 text-faint/60")}>
      {icon}
    </span>
  );
}

/**
 * The coach's look at one check-in: where it sits in the programme, their start photo next to the latest one,
 * the weight numbers that matter, and weight at every check-in.
 */
export function CheckInReview({ d, goal, base }: { d: CheckInReviewData; goal: Goal; base: string }) {
  const href = (id: string) => `${base}?view=overview&checkin=${id}`;
  const pct = d.totalWeeks ? Math.min(100, Math.round((Math.min(d.week, d.totalWeeks) / d.totalWeeks) * 100)) : null;
  const pastEnd = d.totalWeeks !== null && d.week > d.totalWeeks;
  const firstPhoto = Object.values(d.photos).find((p) => p?.now);
  // The right-hand photo is "Check-in N" when it was taken around this check-in, otherwise just the latest one.
  const nowLabel = firstPhoto?.now && diffDays(d.day, firstPhoto.now.day) <= 7 ? `Check-in ${d.n}` : "Latest";
  const toGoal = d.kg !== null && d.goalKg !== null ? Math.round((d.goalKg - d.kg) * 10) / 10 : null;

  const lastT = onTrack(d.vsLast, goal);
  const startT = onTrack(d.sinceStart, goal);
  const tiles = [
    { label: "Weight", value: d.kg === null ? "–" : kg(d.kg), unit: d.kg === null ? "" : "kg", note: d.kg === null ? "Not given" : null, t: null },
    {
      label: "Vs last check-in",
      value: d.vsLast === null ? "–" : signed(d.vsLast),
      unit: d.vsLast === null ? "" : "kg",
      note: d.vsLast === null ? (d.n === 1 ? "First check-in" : "No earlier weight") : toneWord(lastT),
      t: lastT,
    },
    {
      label: "Since start",
      value: d.sinceStart === null ? "–" : signed(d.sinceStart),
      unit: d.sinceStart === null ? "" : "kg",
      note: [toneWord(startT), d.start ? `from ${kg(d.start.kg)} kg` : null].filter(Boolean).join(" · ") || null,
      t: startT,
    },
  ];

  return (
    <Card className="space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div aria-hidden className="eyebrow">
            Check-in {d.n} <span className="whitespace-nowrap">of {d.total}</span>
          </div>
          <h2 className="mt-1 font-display text-2xl uppercase leading-none">
            <span className="sr-only">
              Check-in {d.n} of {d.total},{" "}
            </span>
            Week {d.week}
            {d.totalWeeks && !pastEnd ? <span className="text-mute"> of {d.totalWeeks}</span> : null}
          </h2>
          <p className="mt-1 text-sm text-mute">
            Sent {fmtDay(d.day, { weekday: true })}
            {pastEnd && ` · past the end of their ${d.totalWeeks}-week plan`}
          </p>
        </div>
        {d.total > 1 && (
          <nav aria-label="Other check-ins" className="flex shrink-0 gap-2">
            <Arrow dir="prev" href={d.prevId ? href(d.prevId) : null} />
            <Arrow dir="next" href={d.nextId ? href(d.nextId) : null} />
          </nav>
        )}
      </div>
      {pct !== null && (
        <div aria-hidden className="h-1.5 overflow-hidden rounded-full bg-char-2">
          <div className="h-full rounded-full bg-gold" style={{ width: `${pct}%` }} />
        </div>
      )}

      {Object.keys(d.photos).length > 0 && (
        <section aria-label="Progress photos" className="space-y-2">
          <h3 className="font-display text-lg uppercase">Progress photos</h3>
          <CheckInPhotos photos={d.photos} nowLabel={nowLabel} />
        </section>
      )}

      {d.weighIns.length === 0 ? (
        <p className="text-sm text-mute">No weight yet. Once they add one to a check-in, you&apos;ll see how it changes here.</p>
      ) : (
      <dl className="grid grid-cols-3 gap-2">
        {tiles.map((t) => (
          <div key={t.label} className="min-w-0 rounded-xl bg-char-2 p-2.5 min-[400px]:p-3">
            <dt className="text-xs text-mute">{t.label}</dt>
            {/* On the narrowest phones a long number pushes "kg" onto the next line rather than out of the box. */}
            <dd className={cx("mt-0.5 flex flex-wrap items-baseline gap-x-0.5 font-display text-xl leading-none tabular-nums min-[400px]:text-2xl", toneCls(t.t))}>
              {t.value}
              {t.unit && <span className="text-xs text-mute min-[400px]:text-sm">{t.unit}</span>}
            </dd>
            {t.note && <dd className="mt-1 text-xs text-mute">{t.note}</dd>}
          </div>
        ))}
      </dl>
      )}

      {d.weighIns.length > 0 && (
        <section aria-label="Weight at each check-in" className="space-y-1">
          <h3 className="font-display text-lg uppercase">Weight at each check-in</h3>
          {d.start && d.kg !== null && (
            <p className="text-sm text-mute">
              {d.sinceStart === 0 ? "The same as" : d.sinceStart! < 0 ? `Down ${kg(-d.sinceStart!)} kg since` : `Up ${kg(d.sinceStart!)} kg since`} the start ({kg(d.start.kg)} kg on{" "}
              {fmtDay(d.start.day)}).
              {toGoal !== null && (toGoal === 0 ? " At their goal." : ` ${kg(Math.abs(toGoal))} kg to their goal of ${kg(d.goalKg!)} kg.`)}
            </p>
          )}
          <CheckInWeightChart points={d.weighIns} currentId={d.id} goalKg={d.goalKg} hrefBase={`${base}?view=overview&checkin=`} />
        </section>
      )}
    </Card>
  );
}
