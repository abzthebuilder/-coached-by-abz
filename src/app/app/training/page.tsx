import { requireClient } from "@/lib/auth";
import { db } from "@/lib/db";
import { fmtDay, todayIn } from "@/lib/dates";
import { activePlan, planLogs, plannedPerWeek } from "@/lib/progress";
import { totalWeeks } from "@/lib/programme";
import { ProgrammeView } from "@/components/programme-view";
import { deleteWorkoutLogAction } from "@/app/actions/client";
import { ButtonLink, Card, CardTitle, Empty, PageHeader, fmtNum, plural } from "@/components/ui";
import { ConfirmButton } from "@/components/confirm-button";
import { Check } from "@/components/icons";

export const metadata = { title: "Training" };

export default async function Training({ searchParams }: { searchParams: Promise<{ logged?: string }> }) {
  const { user, profile } = await requireClient();
  const sp = await searchParams;
  const today = todayIn(user.timezone);
  const [plan, logs] = await Promise.all([
    activePlan(profile.id),
    db.workoutLog.findMany({
      where: { clientId: profile.id },
      orderBy: [{ day: "desc" }, { createdAt: "desc" }],
      take: 15,
      include: { sets: { orderBy: [{ exerciseKey: "asc" }, { setNumber: "asc" }] } },
    }),
  ]);
  const done = plan ? await planLogs(profile.id, plan) : [];
  // Just saved a session: a short summary of it (only ever this client's own log).
  const saved =
    sp.logged && sp.logged !== "1"
      ? await db.workoutLog.findFirst({ where: { id: sp.logged, clientId: profile.id }, include: { sets: true } })
      : null;
  const savedStats = saved && {
    exercises: new Set(saved.sets.map((s) => s.exerciseKey)).size,
    sets: saved.sets.length,
    reps: saved.sets.reduce((n, s) => n + s.reps, 0),
    kg: Math.round(saved.sets.reduce((n, s) => n + s.weightKg * s.reps, 0)),
  };
  const perWeek = plannedPerWeek(plan, today);
  const weeks = plan ? totalWeeks(plan.blocks) : 0;
  return (
    <div className="space-y-4">
      <PageHeader eyebrow="Your programme" title={plan?.name ?? "Training"}>
        {plan
          ? [plural(weeks, "week"), perWeek > 0 && `${plural(perWeek, "session")} a week`].filter(Boolean).join(" · ")
          : "Your coach will assign your plan soon."}
      </PageHeader>
      {saved && savedStats ? (
        <section
          role="status"
          aria-labelledby="saved-title"
          className="rounded-3xl border border-gold/40 bg-char bg-[radial-gradient(120%_90%_at_100%_0%,color-mix(in_oklab,var(--color-gold)_16%,transparent),transparent_60%)] p-5"
        >
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gold text-ink">
              <Check size={22} />
            </span>
            <div className="min-w-0">
              <div className="eyebrow">Workout saved{saved.day === today ? "" : ` · ${fmtDay(saved.day, { weekday: true })}`}</div>
              <h2 id="saved-title" className="font-display text-2xl uppercase leading-tight [overflow-wrap:anywhere]">
                {saved.name} done
              </h2>
            </div>
          </div>
          <dl className="mt-4 grid grid-cols-3 gap-2 text-center">
            {[
              ["Exercises", fmtNum(savedStats.exercises)],
              ["Sets", fmtNum(savedStats.sets)],
              savedStats.kg > 0 ? ["kg lifted", fmtNum(savedStats.kg)] : ["Reps", fmtNum(savedStats.reps)],
            ].map(([label, value]) => (
              <div key={label} className="flex flex-col-reverse rounded-xl bg-char-2 px-2 py-2.5">
                <dt className="mt-1 text-xs text-mute">{label}</dt>
                <dd className="font-display text-2xl tabular leading-none">{value}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-3 text-sm text-mute">Nice work. It&apos;s in your history, and ABZ can see it too.</p>
        </section>
      ) : (
        sp.logged && (
          <div className="rounded-xl bg-gold/10 p-3 text-sm text-gold" role="status">
            Workout saved. Nice work.
          </div>
        )
      )}
      {plan && plan.blocks.length > 0 && (
        <ProgrammeView
          startDay={plan.startDay}
          today={today}
          logs={done}
          blocks={plan.blocks.map((b) => ({
            id: b.id,
            name: b.name,
            weeks: b.weeks,
            workouts: b.workouts.map((w) => ({
              id: w.id,
              name: w.name,
              focus: w.focus,
              notes: w.notes,
              days: w.days,
              exercises: w.exercises.map(({ id, name, sets, reps, notes }) => ({ id, name, sets, reps, notes })),
            })),
          }))}
        />
      )}
      {plan?.notes && (
        <Card>
          <div className="eyebrow mb-1">Coach notes</div>
          <p className="whitespace-pre-line text-sm text-mute">{plan.notes}</p>
        </Card>
      )}
      <ButtonLink href="/app/training/log/custom" variant="ghost" className="w-full">
        Log an extra session
      </ButtonLink>

      <Card>
        <CardTitle eyebrow="History" title="Recent workouts" />
        {logs.length === 0 ? (
          <Empty>No workouts logged yet.</Empty>
        ) : (
          <ul className="divide-y divide-line/60">
            {logs.map((l) => {
              const byEx = new Map<string, string[]>();
              for (const s of l.sets) byEx.set(s.exerciseName, [...(byEx.get(s.exerciseName) ?? []), `${s.weightKg}×${s.reps}`]);
              return (
                <li key={l.id} className="py-0.5">
                  <details>
                    <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3">
                      <span className="font-semibold">{l.name}</span>
                      <span className="text-sm text-mute">{fmtDay(l.day, { weekday: true })}</span>
                    </summary>
                    <ul className="mt-2 space-y-1 text-sm">
                      {[...byEx.entries()].map(([n, s]) => (
                        <li key={n} className="flex justify-between gap-3">
                          <span className="text-mute">{n}</span>
                          <span className="tabular text-right">{s.join("  ")}</span>
                        </li>
                      ))}
                    </ul>
                    {l.notes && <p className="mt-2 text-sm italic text-mute">“{l.notes}”</p>}
                    <form action={deleteWorkoutLogAction} className="mt-1 pb-1.5 text-right">
                      <input type="hidden" name="id" value={l.id} />
                      <ConfirmButton message={`Delete your ${l.name} log from ${fmtDay(l.day, { weekday: true })}? This can't be undone.`} className="min-h-11 text-xs text-warn">
                        Delete this log
                      </ConfirmButton>
                    </form>
                  </details>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}
