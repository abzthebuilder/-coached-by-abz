import Link from "next/link";
import { requireClient } from "@/lib/auth";
import { db } from "@/lib/db";
import { diffDays, dueLabel, fmtDay, relativeDay, relativeDayInline, todayIn, WEEKDAY_NAMES } from "@/lib/dates";
import { activePlan, currentTarget, loadDayPoints, nextWorkout } from "@/lib/progress";
import { statusForProfile } from "@/lib/checkins";
import { tasksForToday } from "@/lib/tasks";
import { mean } from "@/lib/metrics";
import { TaskItem } from "@/components/task-item";
import { QuickActions } from "@/components/quick-actions";
import { unreadCount } from "@/lib/community";
import { COMMUNITY_TAGLINE } from "@/content/community";
import { HomeScreenTip } from "@/components/home-screen-tip";
import { CheckInDraftReminder } from "@/components/checkin-draft-reminder";
import { ButtonLink, Card, CardTitle, Empty, cx, fmtNum } from "@/components/ui";
import { CoachAvatar } from "@/components/coach-avatar";
import { LogStepsSheet } from "@/components/log-steps-sheet";
import { ArrowRight, Check, ChevronRight, ICON_PATHS, PathIcon } from "@/components/icons";
import { CountUp } from "@/components/motion/count-up";
import { Ring } from "@/components/motion/ring";
import { unreadForClient } from "@/lib/messages";

function Bar({ value, target }: { value: number | null; target: number }) {
  const pct = value === null ? 0 : Math.min(100, (value / target) * 100);
  return (
    <div className="h-2 overflow-hidden rounded-full bg-char-3" aria-hidden>
      <div className="bar-fill h-full rounded-full bg-gold" style={{ width: `${pct}%` }} />
    </div>
  );
}

export const metadata = { title: "Today" };

export default async function Today({ searchParams }: { searchParams: Promise<{ welcome?: string }> }) {
  const { user, profile } = await requireClient();
  const sp = await searchParams;
  const today = todayIn(user.timezone);
  const [plan, target, { status, last }, tasks, points] = await Promise.all([
    activePlan(profile.id),
    currentTarget(profile.id, today),
    statusForProfile(profile, today),
    tasksForToday(profile.id, today),
    loadDayPoints(profile.id, today, 7),
  ]);
  const next = await nextWorkout(profile.id, plan, today);
  const todayLog = points[points.length - 1];
  const doneToday = await db.workoutLog.findFirst({ where: { clientId: profile.id, day: today } });
  const stepAvg = mean(points.map((p) => p.steps));
  const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hour12: false, timeZone: user.timezone }).format(new Date()));
  const greeting = hour < 12 ? "Morning" : hour < 18 ? "Afternoon" : "Evening";
  const communityMember = await db.communityMember.findUnique({ where: { userId: user.id } });
  const communityUnread = communityMember && !communityMember.removedAt ? await unreadCount(user.id) : 0;
  const awaitingReply = last && (await db.checkInReply.count({ where: { checkInId: last.id } })) === 0;
  const unreadDms = await unreadForClient(profile.id, user.id);
  // The latest thing ABZ sent in the last week (a message or a check-in reply), shown at the top.
  const weekAgo = new Date(Date.now() - 7 * 86400000);
  const [lastDm, lastReply] = await Promise.all([
    db.directMessage.findFirst({
      where: { clientId: profile.id, authorId: { not: user.id }, createdAt: { gte: weekAgo } },
      orderBy: { createdAt: "desc" },
      select: { body: true, audioKey: true, createdAt: true },
    }),
    db.checkInReply.findFirst({
      where: { checkIn: { clientId: profile.id }, authorId: { not: user.id }, createdAt: { gte: weekAgo } },
      orderBy: { createdAt: "desc" },
      select: { body: true, audioKey: true, createdAt: true, checkInId: true },
    }),
  ]);
  const note =
    lastDm && (unreadDms > 0 || !lastReply || lastDm.createdAt >= lastReply.createdAt)
      ? { href: "/app/messages", text: lastDm.body || "Sent you a voice note.", at: lastDm.createdAt }
      : lastReply
        ? { href: `/app/check-ins/${lastReply.checkInId}`, text: lastReply.body ? `On your check-in: ${lastReply.body}` : "Replied to your check-in with a voice note.", at: lastReply.createdAt }
        : null;
  const checkInDue = status.state !== "upcoming";
  const foodHref = `/app/nutrition/add?day=${today}&meal=${hour < 11 ? "BREAKFAST" : hour < 15 ? "LUNCH" : hour < 21 ? "DINNER" : "SNACKS"}`;
  const freq = profile.checkInFrequency === "WEEKLY" ? "Weekly" : "Monthly";

  const workoutCard = (hero: boolean) => (
    <section
      aria-labelledby="next-workout"
      className={cx(
        hero
          ? "relative overflow-hidden rounded-3xl border border-gold/40 bg-char bg-[radial-gradient(120%_90%_at_100%_0%,color-mix(in_oklab,var(--color-gold)_16%,transparent),transparent_60%)] p-5"
          : "rounded-2xl border border-line/70 bg-char p-4 sm:p-5",
      )}
    >
      <div className="eyebrow mb-1 flex flex-wrap items-center gap-x-1.5">
        {doneToday && <Check size={14} />}
        {[doneToday ? "Done today · Next up" : next?.weekDone ? "Week done · Next up" : hero ? "Up next" : "Next workout", next && `Week ${next.week}${next.day ? ` · Day ${next.day}` : ""}`]
          .filter(Boolean)
          .join(" · ")}
      </div>
      <h2 id="next-workout" className={cx("font-display uppercase leading-tight [overflow-wrap:anywhere]", hero ? "text-4xl" : "text-xl")}>
        {next ? next.workout.name : "No plan yet"}
      </h2>
      {next ? (
        <>
          {next.workout.focus && <p className="mt-1 text-sm text-mute">{next.workout.focus}</p>}
          <ul className={cx("space-y-1.5 text-sm text-mute", hero ? "mt-4" : "mt-3")}>
            {next.workout.exercises.slice(0, hero ? 4 : 5).map((e) => (
              <li key={e.id} className="flex justify-between gap-3">
                <span className="text-bone [overflow-wrap:anywhere]">{e.name}</span>
                <span className={cx("tabular shrink-0", hero && "text-gold")}>
                  {e.sets} × {e.reps}
                </span>
              </li>
            ))}
            {next.workout.exercises.length > (hero ? 4 : 5) && <li>+{next.workout.exercises.length - (hero ? 4 : 5)} more</li>}
          </ul>
          <ButtonLink href={`/app/training/log/${next.workout.id}`} variant={hero ? "gold" : "ghost"} className="mt-5 w-full">
            Start {next.workout.name}
            <ArrowRight size={18} />
          </ButtonLink>
        </>
      ) : (
        <>
          <p className="mt-2 text-sm text-mute">Your coach is putting your training plan together. You can still log a session.</p>
          {hero && (
            <ButtonLink href="/app/training/log/custom" className="mt-5 w-full">
              Log a session
              <ArrowRight size={18} />
            </ButtonLink>
          )}
        </>
      )}
    </section>
  );

  return (
    <div className="space-y-4">
      {sp.welcome && (
        <div className="rounded-2xl border border-gold/50 bg-gold/10 p-4 text-sm">
          <strong className="text-gold">You&apos;re in.</strong> This is your Today screen. Your coach will add your plan and targets
          here. Log your steps and workouts as you go.
        </div>
      )}
      <header>
        <div className="eyebrow">{fmtDay(today, { weekday: true })}</div>
        <h1 className="font-display text-4xl uppercase leading-tight">
          {greeting}, {user.name.split(" ")[0]}
        </h1>
      </header>

      {note && (
        <Link
          href={note.href}
          className={cx("press flex items-center gap-3 rounded-2xl border p-4", unreadDms > 0 ? "border-gold/60 bg-gold/10" : "border-gold/30 bg-gold/[0.05]")}
        >
          <CoachAvatar size={44} />
          <span className="min-w-0 flex-1">
            <span className="flex items-baseline justify-between gap-2">
              <span className="font-semibold text-gold">
                {unreadDms > 0 ? (unreadDms === 1 ? "New message from ABZ" : `${unreadDms} new messages from ABZ`) : "From ABZ"}
              </span>
              <span className="shrink-0 text-xs text-faint">{relativeDay(todayIn(user.timezone, note.at), today)}</span>
            </span>
            {/* Two lines here; the whole message is one tap away (and in the title for a mouse). */}
            <span title={note.text} className="mt-0.5 line-clamp-2 text-sm text-bone/90 [overflow-wrap:anywhere]">
              {note.text}
            </span>
          </span>
          <ChevronRight size={18} className="text-gold" />
        </Link>
      )}

      <CheckInDraftReminder profileId={profile.id} />

      {/* The one thing to do today, big and gold: a due check-in, otherwise today's session. */}
      {checkInDue ? (
        <section
          aria-labelledby="checkin-due"
          className="relative overflow-hidden rounded-3xl border border-gold/40 bg-char bg-[radial-gradient(120%_90%_at_100%_0%,color-mix(in_oklab,var(--color-gold)_16%,transparent),transparent_60%)] p-5"
        >
          <div className="eyebrow mb-1">{freq} check-in</div>
          <h2 id="checkin-due" className="font-display text-4xl uppercase leading-tight">
            {status.state === "overdue" ? "Check-in overdue" : "Check-in due today"}
          </h2>
          <p className="mt-2 text-sm text-mute">
            {status.state === "overdue"
              ? `It was due ${fmtDay(status.dueDay, { weekday: true })}, ${relativeDayInline(status.dueDay, today)}. Send it when you're ready and ABZ will reply in the app.`
              : "Send it today and ABZ will reply in the app with feedback."}
          </p>
          <ButtonLink href="/app/check-ins/new" className="mt-5 w-full">
            Start check-in
            <ArrowRight size={18} />
          </ButtonLink>
        </section>
      ) : (
        workoutCard(true)
      )}

      <QuickActions
        workoutHref={next ? `/app/training/log/${next.workout.id}` : "/app/training/log/custom"}
        foodHref={foodHref}
        today={today}
        stepsToday={todayLog?.steps ?? null}
      />

      {checkInDue && workoutCard(false)}

      {/* Targets */}
      <Card>
        <CardTitle
          eyebrow="Today's targets"
          title="Nutrition"
          action={
            <Link href="/app/nutrition" className="min-h-11 text-sm font-semibold text-gold">
              Food diary
            </Link>
          }
        />
        {target ? (
          <div className="space-y-3">
            <div className="flex items-center gap-4">
              <Ring value={todayLog?.calories ?? null} max={target.calories} size={88} stroke={8}>
                {todayLog?.calories == null ? (
                  <PathIcon d={ICON_PATHS.food} size={26} className="text-gold" />
                ) : (
                  <>
                    <span className="font-display text-xl leading-none">
                      {target.calories > 0 ? Math.min(100, Math.round((todayLog.calories / target.calories) * 100)) : 0}%
                    </span>
                    <span className="text-xs text-mute">of target</span>
                  </>
                )}
              </Ring>
              <div className="min-w-0">
                <div className="text-sm text-mute">Calories</div>
                {todayLog?.calories == null ? (
                  <>
                    <div className="tabular">
                      <span className="font-display text-3xl">{fmtNum(target.calories)}</span>
                      <span className="text-mute"> kcal to go</span>
                    </div>
                    <Link href={foodHref} className="-my-2 inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-gold">
                      Log your first meal
                      <ArrowRight size={16} />
                    </Link>
                  </>
                ) : (
                  <>
                    <div className="tabular">
                      <span className="font-display text-3xl">
                        <CountUp value={todayLog.calories} />
                      </span>
                      <span className="text-mute"> / {fmtNum(target.calories)} kcal</span>
                    </div>
                    <div className="text-sm text-mute">
                      {todayLog.calories <= target.calories
                        ? `${fmtNum(target.calories - todayLog.calories)} left today`
                        : `${fmtNum(todayLog.calories - target.calories)} over today`}
                    </div>
                  </>
                )}
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  ["Protein", todayLog?.proteinG, target.proteinG],
                  ["Carbs", todayLog?.carbsG, target.carbsG],
                  ["Fat", todayLog?.fatG, target.fatG],
                ] as const
              ).map(([l, v, t]) => (
                <div key={l} className="rounded-xl bg-char-2 p-3">
                  <div className="text-xs text-mute">{l}</div>
                  <div className="tabular">
                    <span className={cx("font-display text-2xl", v == null && "text-mute")}>{fmtNum(v ?? 0)}</span>
                    <span className="text-xs text-mute"> / {t}g</span>
                  </div>
                  <Bar value={v ?? null} target={t} />
                </div>
              ))}
            </div>
          </div>
        ) : (
          <Empty>Your coach hasn&apos;t set your targets yet.</Empty>
        )}
      </Card>

      {/* Steps */}
      <Card>
        <CardTitle eyebrow="Daily goal" title="Steps" />
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            {todayLog?.steps != null ? (
              <>
                <div className="font-display tabular text-5xl leading-none">
                  <CountUp value={todayLog.steps} />
                </div>
                <div className="mt-1 text-sm text-mute">{target ? `of ${fmtNum(target.stepGoal)} goal` : "today"}</div>
              </>
            ) : (
              <>
                <div className="font-display text-3xl uppercase leading-none">No steps yet</div>
                <LogStepsSheet
                  today={today}
                  stepsToday={null}
                  triggerClassName="-my-1 inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-gold"
                  trigger={
                    <>
                      Add steps
                      <ArrowRight size={16} />
                    </>
                  }
                />
              </>
            )}
            {stepAvg != null && (
              <div className="mt-3 text-sm text-mute">
                <span className="font-display tabular text-xl text-bone">{fmtNum(stepAvg)}</span> 7-day average
              </div>
            )}
          </div>
          {target && (
            <Ring value={todayLog?.steps ?? null} max={target.stepGoal} size={88} stroke={8}>
              {todayLog?.steps == null ? (
                <>
                  <span className="font-display tabular text-lg leading-none">{fmtNum(target.stepGoal)}</span>
                  <span className="text-xs text-mute">goal</span>
                </>
              ) : (
                <>
                  <span className="font-display text-xl leading-none">
                    {target.stepGoal > 0 ? Math.min(100, Math.round((todayLog.steps / target.stepGoal) * 100)) : 0}%
                  </span>
                  <span className="text-xs text-mute">of goal</span>
                </>
              )}
            </Ring>
          )}
        </div>
      </Card>

      {/* Tasks */}
      <Card>
        <CardTitle eyebrow="From your coach" title="Tasks" />
        {tasks.length === 0 ? (
          <Empty>No tasks right now.</Empty>
        ) : (
          <ul className="space-y-2">
            {tasks.map((t) => {
              const due = t.frequency === "ONCE" && t.dueDay ? dueLabel(t.dueDay, today) : null;
              const when = t.frequency === "DAILY" ? "Every day" : t.frequency === "WEEKLY" ? "This week" : t.done ? "Done" : due ? due.text : "";
              return (
                <li key={t.id}>
                  <TaskItem
                    id={t.id}
                    title={t.title}
                    notes={t.notes}
                    when={when}
                    overdue={!!due?.overdue}
                    done={t.done}
                    streak={t.streak}
                    unit={t.frequency === "DAILY" ? "day" : t.frequency === "WEEKLY" ? "week" : null}
                  />
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      {/* Check-in (when it's due, it's the big card at the top instead) */}
      {!checkInDue && (
        <Card>
          <CardTitle eyebrow={`${freq} check-in`} title="Next check-in" />
          <div className="font-display text-3xl uppercase">{relativeDay(status.dueDay, today)}</div>
          <div className="text-sm text-mute">
            {fmtDay(status.dueDay, { weekday: true })}
            {profile.checkInFrequency === "WEEKLY" ? ` · every ${WEEKDAY_NAMES[profile.checkInWeekday]}` : ""}
          </div>
          {awaitingReply && <p className="mt-3 text-sm text-mute">Your last check-in is with your coach.</p>}
          {diffDays(status.dueDay, today) <= 2 && (
            <ButtonLink href="/app/check-ins/new" variant="ghost" className="mt-4 w-full">
              Start check-in early
            </ButtonLink>
          )}
        </Card>
      )}

      {/* Community */}
      {!communityMember?.removedAt && (
        <Link href="/app/community" className="flex min-h-16 items-center justify-between gap-3 rounded-2xl border border-line/70 bg-char p-4">
          <div>
            <div className="eyebrow mb-0.5">Community</div>
            <div className="font-semibold">
              {communityMember
                ? communityUnread
                  ? `${communityUnread} new message${communityUnread > 1 ? "s" : ""}`
                  : "Open the group chat"
                : "Join the group chat"}
            </div>
            {!communityMember && <div className="text-sm text-mute">{COMMUNITY_TAGLINE}</div>}
          </div>
          <ArrowRight size={18} className="shrink-0 text-gold" />
        </Link>
      )}

      <HomeScreenTip />
    </div>
  );
}
