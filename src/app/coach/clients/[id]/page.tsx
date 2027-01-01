import Link from "next/link";
import { requireCoach, requireCoachedClient } from "@/lib/auth";
import { db } from "@/lib/db";
import { addDays, dueLabel, fmtDay, relativeDay, relativeDayInline, startOfWeek, todayIn, WEEKDAY_NAMES } from "@/lib/dates";
import { MEALS } from "@/lib/food-math";
import { activePlan, currentTarget, loadDayPoints, plannedPerWeek } from "@/lib/progress";
import { adherence, type Adherence } from "@/lib/metrics";
import { statusForProfile } from "@/lib/checkins";
import { coachExerciseNames } from "@/lib/coach";
import { blockLabel, blockSpan, DAYS, daysLabel, programmeNow, workoutsOnDay } from "@/lib/programme";
import {
  addBlockAction,
  addTaskAction,
  addWorkoutToPlanAction,
  copyBlockAction,
  moveBlockAction,
  removeBlockAction,
  saveBlockAction,
  archiveTaskAction,
  coachReplyAction,
  createPlanAction,
  createResetLinkAction,
  deleteClientAction,
  removePlanWorkoutAction,
  saveNutritionNotesAction,
  savePlanWorkoutAction,
  saveProfileAction,
  updatePlanAction,
} from "@/app/actions/coach";
import { ProgressDashboard, asTab } from "@/components/progress/dashboard";
import { CheckInSummary, ReplyThread } from "@/components/checkin-view";
import { CheckInReview } from "@/components/checkin-review";
import { loadCheckInReview } from "@/lib/checkin-review";
import { NutritionPlanner } from "@/components/nutrition-planner";
import { maintenanceFromLogs } from "@/lib/energy";
import { LeadAnswers } from "@/components/lead-answers";
import { ExerciseEditor } from "@/components/exercise-editor";
import { GrowingText } from "@/components/growing-text";
import { LinkActionForm } from "@/components/invite-form";
import { ActionForm, SubmitButton } from "@/components/form";
import { Badge, Card, CardTitle, Empty, Field, TabNav, cx, fmtMax, fmtNum, plural, BackLink } from "@/components/ui";
import { ConfirmButton } from "@/components/confirm-button";
import { streak } from "@/lib/streak";
import { ReplyComposer } from "@/components/reply-composer";
import { loadThread, markThreadRead } from "@/lib/messages";
import { MessageThread } from "@/components/message-thread";

const VIEWS = ["overview", "messages", "plan", "nutrition", "tasks", "logs", "check-ins", "profile"] as const;
type View = (typeof VIEWS)[number];
const VIEW_LABEL: Record<View, string> = { overview: "Overview", messages: "Messages", plan: "Plan", nutrition: "Nutrition", tasks: "Tasks", logs: "Logs", "check-ins": "Check-ins", profile: "Profile" };
const GOAL_LABEL = { FAT_LOSS: "Fat loss", MUSCLE_GAIN: "Muscle gain", RECOMP: "Recomp", STRENGTH: "Strength" } as const;

export default async function ClientDetail({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ view?: string; tab?: string; checkin?: string; block?: string; open?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const { profile } = await requireCoachedClient(id);
  const view: View = VIEWS.includes(sp.view as View) ? (sp.view as View) : "overview";
  const today = todayIn(profile.user.timezone);
  const base = `/coach/clients/${profile.id}`;
  const { status } = await statusForProfile(profile, today);
  // Opening Messages marks them read, so count before that.
  const unreadDms = view === "messages" ? 0 : await db.directMessage.count({ where: { clientId: profile.id, authorId: profile.userId, readAt: null } });

  return (
    <div className="space-y-4">
      <BackLink href="/coach">Clients</BackLink>
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="eyebrow">{GOAL_LABEL[profile.goal]} · since {fmtDay(profile.startDay, { year: true })}</div>
          <h1 className="font-display text-4xl uppercase leading-none [overflow-wrap:anywhere] sm:text-5xl">{profile.user.name}</h1>
          <div className="mt-1 text-sm text-mute [overflow-wrap:anywhere]">{profile.user.email}</div>
        </div>
        <div className="text-sm sm:text-right">
          <div className="text-mute">Next check-in</div>
          <div className="font-semibold">
            {relativeDay(status.dueDay, today)}{" "}
            {status.state === "overdue" && <Badge tone="warn">Overdue</Badge>}
          </div>
        </div>
      </header>
      <TabNav
        label="Client sections"
        items={VIEWS.map((v) => ({
          href: `${base}?view=${v}`,
          label: v === "messages" && unreadDms > 0 ? `Messages (${unreadDms} new)` : VIEW_LABEL[v],
          current: view === v,
        }))}
      />

      {view === "overview" && <Overview profileId={profile.id} goal={profile.goal} today={today} base={base} tab={sp.tab} checkinId={sp.checkin} />}
      {view === "messages" && <MessagesView clientId={profile.id} firstName={profile.user.name.split(" ")[0]} />}
      {view === "plan" && <PlanView clientId={profile.id} coachId={profile.coachId} today={today} blockId={sp.block} openId={sp.open} />}
      {view === "nutrition" && <NutritionView profile={profile} today={today} />}
      {view === "tasks" && <TasksView clientId={profile.id} today={today} />}
      {view === "logs" && <LogsView clientId={profile.id} today={today} />}
      {view === "check-ins" && <CheckInsView clientId={profile.id} base={base} />}
      {view === "profile" && <ProfileView profile={profile} />}
    </div>
  );
}

function AdherenceCard({ a7, a30 }: { a7: Adherence; a30: Adherence }) {
  const row = (label: string, f: (a: Adherence) => string) => (
    <tr>
      <td className="py-2 text-mute">{label}</td>
      <td className="tabular py-2 text-right font-semibold">{f(a7)}</td>
      <td className="tabular py-2 text-right font-semibold">{f(a30)}</td>
    </tr>
  );
  const pct = (v: number | null) => (v === null ? "–" : `${v}%`);
  return (
    <Card>
      <CardTitle eyebrow="How closely they're following the plan" title="Adherence" />
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-xs uppercase tracking-wide text-faint">
            <th className="py-1 font-medium"><span className="sr-only">Measure</span></th>
            <th className="py-1 text-right font-medium">7 days</th>
            <th className="py-1 text-right font-medium">30 days</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line/60">
          {row("Workouts done", (a) => `${a.workoutsDone}/${a.workoutsAssigned}`)}
          {row("Days logged", (a) => `${a.loggedDays}/${a.days}`)}
          {row("Calories within 10%", (a) => pct(a.caloriesHit))}
          {row("Protein hit", (a) => pct(a.proteinHit))}
          {row("Avg steps", (a) => (a.stepsAvg === null ? "–" : `${fmtNum(a.stepsAvg)}`))}
          {row("Step goal hit", (a) => pct(a.stepsHit))}
        </tbody>
      </table>
    </Card>
  );
}

async function Overview({
  profileId,
  goal,
  today,
  base,
  tab,
  checkinId,
}: {
  profileId: string;
  goal: "FAT_LOSS" | "MUSCLE_GAIN" | "RECOMP" | "STRENGTH";
  today: string;
  base: string;
  tab?: string;
  checkinId?: string;
}) {
  const [points, plan, target] = await Promise.all([loadDayPoints(profileId, today, 30), activePlan(profileId), currentTarget(profileId, today)]);
  const wpw = plannedPerWeek(plan, today);
  const include = { replies: { orderBy: { createdAt: "asc" as const }, include: { author: { select: { name: true, role: true } } } } };
  const checkIn =
    (checkinId && (await db.checkIn.findFirst({ where: { id: checkinId, clientId: profileId }, include }))) ||
    (await db.checkIn.findFirst({ where: { clientId: profileId }, orderBy: { createdAt: "desc" }, include }));
  const [saved, client] = await Promise.all([
    db.savedReply.findMany({ where: { coach: { coachedClients: { some: { id: profileId } } } }, orderBy: { title: "asc" }, select: { id: true, title: true, body: true } }),
    db.clientProfile.findUnique({ where: { id: profileId }, select: { user: { select: { name: true } } } }),
  ]);
  const firstName = client?.user.name.split(" ")[0] ?? "";
  const review = checkIn ? await loadCheckInReview(profileId, checkIn.id) : null;

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
      {/* On a phone the columns stack: the check-in's photos and numbers, then its answers and the reply box,
          then everything else. On wider screens the answers and reply box sit alongside. */}
      <div className="min-w-0 max-lg:contents lg:space-y-4">
        {review && (
          <div className={cx("min-w-0", checkinId && "max-lg:order-first")}>
            <CheckInReview d={review} goal={goal} base={base} />
          </div>
        )}
        <div className="min-w-0">
        <ProgressDashboard
          clientId={profileId}
          today={today}
          goal={goal}
          tab={asTab(tab)}
          hrefFor={(t) => `${base}?view=overview&tab=${t}${checkinId ? `&checkin=${checkinId}` : ""}`}
        />
        </div>
      </div>
      <div className="min-w-0 max-lg:contents lg:space-y-4">
        <Card className={checkinId ? "max-lg:order-first" : undefined}>
          <CardTitle
            eyebrow={checkIn ? `${checkIn.type === "WEEKLY" ? "Weekly" : "Monthly"} · ${fmtDay(checkIn.day, { weekday: true })}` : "Check-in"}
            // Opened from a check-in's Reply link, it may not be the newest one: the date above says which.
            title={checkIn ? (checkinId ? "Check-in" : "Latest check-in") : "No check-ins yet"}
            action={checkIn && <Link href={`${base}?view=check-ins`} className="inline-flex min-h-11 min-w-11 justify-end text-sm text-gold">All</Link>}
          />
          {checkIn ? (
            <div className="space-y-4">
              <CheckInSummary c={checkIn} />
              <div className="border-t border-line/60 pt-4">
                <h3 className="mb-2 font-display text-lg uppercase">Replies</h3>
                <ReplyThread c={checkIn} viewerRole="COACH" />
                <ReplyComposer action={coachReplyAction} hidden={{ checkInId: checkIn.id }} saved={saved} firstName={firstName} />
              </div>
            </div>
          ) : (
            <Empty>Their check-ins will show here next to their progress.</Empty>
          )}
        </Card>
        <AdherenceCard a7={adherence(points, 7, wpw)} a30={adherence(points, 30, wpw)} />
        <Card>
          <CardTitle
            eyebrow="Current targets"
            title={target ? `${fmtNum(target.calories)} kcal` : "Not set"}
            action={<Link href={`${base}?view=nutrition`} className="min-h-11 text-sm font-semibold text-gold">Adjust</Link>}
          />
          {target && (
            <div className="grid grid-cols-2 gap-2 text-center text-sm min-[400px]:grid-cols-4">
              {[["P", target.proteinG, "g"], ["C", target.carbsG, "g"], ["F", target.fatG, "g"], ["Steps", target.stepGoal, ""]].map(([l, v, u]) => (
                <div key={String(l)} className="rounded-xl bg-char-2 p-2">
                  <div className="text-xs text-mute">{l}</div>
                  <div className="font-display tabular text-xl">{fmtNum(Number(v))}{u}</div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}

const WEEK_CHOICES = Array.from({ length: 16 }, (_, i) => i + 1);

function WeeksSelect({ value, id }: { value: number; id?: string }) {
  return (
    <select id={id} name="weeks" className="field tabular" defaultValue={value}>
      {[...new Set([...WEEK_CHOICES, value])].sort((a, b) => a - b).map((n) => (
        <option key={n} value={n}>
          {plural(n, "week")}
        </option>
      ))}
    </select>
  );
}

async function PlanView({ clientId, coachId, today, blockId, openId }: { clientId: string; coachId: string; today: string; blockId?: string; openId?: string }) {
  const [plan, templates, yours] = await Promise.all([
    activePlan(clientId),
    db.workoutTemplate.findMany({ where: { coachId }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    coachExerciseNames(coachId),
  ]);
  const now = plan ? programmeNow(plan, today) : null;
  const picked = plan ? plan.blocks.findIndex((b) => b.id === blockId) : -1;
  const bi = picked >= 0 ? picked : (now?.blockIndex ?? 0);
  const block = plan?.blocks[bi];
  const span = plan && block ? blockSpan(plan.blocks, bi) : null;
  const planBase = `/coach/clients/${clientId}?view=plan`;
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
      <div className="min-w-0 space-y-4">
        {plan && now ? (
          <>
            <Card key={plan.id}>
              <CardTitle
                eyebrow={`Active plan · ${plural(now.total, "week")}`}
                title={plan.name}
              />
              <p className="-mt-1 mb-3 text-sm text-mute">
                {!now.started
                  ? `Starts ${fmtDay(plan.startDay, { weekday: true })}.`
                  : now.finished
                    ? `Finished ${fmtDay(addDays(plan.startDay, now.total * 7 - 1), { weekday: true })}. They keep repeating the last block until you set a new plan.`
                    : `Week ${now.week} of ${now.total} now, in ${blockLabel(now.blockIndex, plan.blocks[now.blockIndex].name)}.`}
              </p>
              <ActionForm action={updatePlanAction} className="space-y-3">
                <input type="hidden" name="planId" value={plan.id} />
                <div className="grid grid-cols-[minmax(0,1fr)_11rem] gap-3 max-sm:grid-cols-1">
                  <Field label="Plan name"><GrowingText className="field" name="name" defaultValue={plan.name} /></Field>
                  <Field label="Week 1 starts"><input type="date" className="field" name="startDay" defaultValue={plan.startDay} required /></Field>
                </div>
                <Field label="Plan notes (shown to client)"><textarea className="field min-h-20" name="notes" defaultValue={plan.notes} /></Field>
                <SubmitButton variant="ghost" className="w-full">Save plan details</SubmitButton>
              </ActionForm>
            </Card>

            <Card>
              <CardTitle eyebrow="Phases of the plan, in order" title="Blocks" />
              <nav aria-label="Blocks" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none]">
                {plan.blocks.map((b, i) => {
                  const sp = blockSpan(plan.blocks, i);
                  return (
                    <Link
                      key={b.id}
                      href={`${planBase}&block=${b.id}`}
                      scroll={false}
                      aria-current={i === bi ? "page" : undefined}
                      className={cx(
                        "press flex min-h-16 w-44 shrink-0 flex-col justify-center rounded-xl border px-3 py-2",
                        i === bi ? "border-gold bg-gold text-ink" : "border-line bg-ink text-bone hover:border-gold/60",
                      )}
                    >
                      <span className={cx("text-xs font-semibold uppercase tracking-[0.16em]", i === bi ? "text-ink/70" : "text-gold")}>
                        Block {i + 1}{i === now.blockIndex && !now.finished ? " · Now" : ""}
                      </span>
                      <span className="font-display text-lg uppercase leading-tight [overflow-wrap:anywhere]">{b.name || "Untitled"}</span>
                      <span className={cx("text-xs", i === bi ? "text-ink/70" : "text-mute")}>
                        {sp.first === sp.last ? `Week ${sp.first}` : `Weeks ${sp.first}-${sp.last}`}
                      </span>
                    </Link>
                  );
                })}
                <form action={addBlockAction} className="shrink-0">
                  <input type="hidden" name="planId" value={plan.id} />
                  <SubmitButton variant="ghost" className="min-h-16 w-32 border-dashed">+ Add block</SubmitButton>
                </form>
              </nav>
            </Card>

            {block && span && (
              // Keyed so switching blocks starts the form fresh instead of keeping the last block's text.
              <Card key={block.id}>
                <CardTitle
                  eyebrow={`${blockLabel(bi, "")} · ${span.first === span.last ? `week ${span.first}` : `weeks ${span.first}-${span.last}`}`}
                  title={block.name || "Untitled block"}
                />
                <ActionForm action={saveBlockAction} className="space-y-3">
                  <input type="hidden" name="blockId" value={block.id} />
                  <div className="grid grid-cols-1 gap-3 min-[400px]:grid-cols-[minmax(0,1fr)_9rem]">
                    <Field label="Block name">
                      <GrowingText className="field" name="name" defaultValue={block.name} placeholder="e.g. Accumulation" maxLength={60} />
                    </Field>
                    <Field label="Block length"><WeeksSelect value={block.weeks} /></Field>
                  </div>
                  <SubmitButton variant="ghost" className="w-full">Save block</SubmitButton>
                </ActionForm>

                <h3 className="label mt-5">Their week in this block</h3>
                <ul className="grid grid-cols-1 gap-x-4 sm:grid-cols-2">
                  {DAYS.map((d) => {
                    const ws = workoutsOnDay(block, d);
                    return (
                      <li key={d} className="flex min-h-10 items-baseline gap-3 border-b border-line/60 py-2 text-sm">
                        <span className="w-12 shrink-0 font-semibold text-gold">Day {d}</span>
                        <span className={cx("min-w-0 [overflow-wrap:anywhere]", ws.length ? "text-bone" : "text-faint")}>
                          {ws.length ? ws.map((w) => w.name).join(" + ") : "Rest"}
                        </span>
                      </li>
                    );
                  })}
                  {block.workouts.some((w) => w.days.length === 0) && (
                    <li className="flex min-h-10 items-baseline gap-3 border-b border-line/60 py-2 text-sm">
                      <span className="w-12 shrink-0 font-semibold text-gold">Any</span>
                      <span className="min-w-0 [overflow-wrap:anywhere]">
                        {block.workouts.filter((w) => w.days.length === 0).map((w) => w.name).join(" + ")} <span className="text-faint">(optional)</span>
                      </span>
                    </li>
                  )}
                </ul>

                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <form action={copyBlockAction}>
                    <input type="hidden" name="blockId" value={block.id} />
                    <SubmitButton variant="outline" className="min-h-11 px-4 text-sm">Copy to a new block</SubmitButton>
                  </form>
                  {plan.blocks.length > 1 && (
                    <>
                      <form action={moveBlockAction}>
                        <input type="hidden" name="blockId" value={block.id} />
                        <input type="hidden" name="dir" value="up" />
                        <button disabled={bi === 0} className="min-h-11 rounded-xl px-3 text-sm text-mute disabled:opacity-40">← Earlier</button>
                      </form>
                      <form action={moveBlockAction}>
                        <input type="hidden" name="blockId" value={block.id} />
                        <input type="hidden" name="dir" value="down" />
                        <button disabled={bi === plan.blocks.length - 1} className="min-h-11 rounded-xl px-3 text-sm text-mute disabled:opacity-40">Later →</button>
                      </form>
                    </>
                  )}
                </div>
                <p className="mt-1 text-xs text-faint">Copy makes the next phase from this one: same workouts and days, ready to change the sets and reps.</p>
                {plan.blocks.length > 1 && (
                  <details className="mt-3">
                    <summary className="min-h-11 cursor-pointer py-2 text-right text-sm text-warn">Remove this block…</summary>
                    <form action={removeBlockAction} className="rounded-xl border border-warn/40 p-3 text-sm">
                      <input type="hidden" name="blockId" value={block.id} />
                      <p className="text-mute">
                        Removes {block.name ? `“${block.name}”` : "this block"} and its {plural(block.workouts.length, "workout")}. Workouts they&apos;ve already logged stay in their history.
                      </p>
                      <SubmitButton variant="danger" className="mt-3 w-full">Yes, remove the block</SubmitButton>
                    </form>
                  </details>
                )}
              </Card>
            )}

            {block?.workouts.map((w) => (
              <Card key={w.id} id={`w-${w.id}`} className="scroll-mt-4">
                <details open={openId === w.id}>
                  <summary className="flex min-h-11 cursor-pointer list-none flex-wrap items-center justify-between gap-x-3 gap-y-1">
                    <span className="min-w-0 flex-1 basis-48">
                      <span className="eyebrow block">{daysLabel(w.days)}</span>
                      <span className="font-display text-xl uppercase [overflow-wrap:anywhere]">{w.name}</span>
                      {w.focus && <span className="block text-sm text-mute">{w.focus}</span>}
                    </span>
                    <span className="shrink-0 text-sm text-mute">{plural(w.exercises.length, "exercise")} · Edit</span>
                  </summary>
                  <div className="mt-3">
                    <ExerciseEditor
                      action={savePlanWorkoutAction}
                      id={w.id}
                      name={w.name}
                      focus={w.focus}
                      notes={w.notes}
                      days={w.days}
                      yours={yours}
                      exercises={w.exercises.map(({ name, sets, reps, notes }) => ({ name, sets, reps, notes }))}
                    />
                    <form action={removePlanWorkoutAction} className="mt-2 text-right">
                      <input type="hidden" name="id" value={w.id} />
                      <ConfirmButton message={`Remove "${w.name}" and its exercises from this plan? This can't be undone. Logged workouts are kept.`} className="min-h-11 text-sm text-warn">
                        Remove from plan
                      </ConfirmButton>
                    </form>
                  </div>
                </details>
              </Card>
            ))}
            {block && (
              <Card>
                <CardTitle title={`Add a workout to ${block.name || `block ${bi + 1}`}`} />
                <form action={addWorkoutToPlanAction} className="flex gap-2">
                  <input type="hidden" name="blockId" value={block.id} />
                  <select name="templateId" className="field" aria-label="Template">
                    <option value="">Blank workout</option>
                    {templates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                  </select>
                  <SubmitButton className="shrink-0">Add</SubmitButton>
                </form>
                <p className="mt-2 text-xs text-faint">
                  It goes on the first free day. Open it to change the days, exercises, sets and reps.
                  {templates.length === 0 && (
                    <>
                      {" "}Build reusable workouts in <Link href="/coach/templates" className="text-gold">Templates</Link>.
                    </>
                  )}
                </p>
              </Card>
            )}
          </>
        ) : (
          <Empty>No training plan assigned yet. Create one to get started.</Empty>
        )}
      </div>
      <Card className="h-fit">
        <CardTitle eyebrow={plan ? "Replaces the active plan" : "Start here"} title="New plan" />
        <ActionForm action={createPlanAction} className="space-y-3">
          <input type="hidden" name="clientId" value={clientId} />
          <Field label="Plan name"><input className="field" name="name" placeholder="e.g. 12-week strength block" required /></Field>
          <Field label="Week 1 starts"><input type="date" className="field" name="startDay" defaultValue={today} required /></Field>
          <div className="grid grid-cols-1 gap-3 min-[400px]:grid-cols-[minmax(0,1fr)_9rem] lg:grid-cols-1 xl:grid-cols-[minmax(0,1fr)_9rem]">
            <Field label="First block"><GrowingText className="field" name="blockName" placeholder="e.g. Accumulation" maxLength={60} /></Field>
            <Field label="First block length"><WeeksSelect value={4} /></Field>
          </div>
          <Field label="Notes"><textarea className="field min-h-16" name="notes" /></Field>
          <SubmitButton className="w-full">Create plan</SubmitButton>
        </ActionForm>
        <p className="mt-2 text-xs text-faint">Add more blocks after (e.g. Strength, then Peak). Old plans and their logs are kept. Lift history carries over.</p>
      </Card>
    </div>
  );
}

type BodyProfile = {
  id: string;
  nutritionNotes: string;
  goal: string;
  sex: "MALE" | "FEMALE" | null;
  birthYear: number | null;
  heightCm: number | null;
  bodyFatPct: number | null;
  activityLevel: "SEDENTARY" | "LIGHT" | "MODERATE" | "VERY_ACTIVE" | "EXTRA_ACTIVE" | null;
};

async function NutritionView({ profile, today }: { profile: BodyProfile; today: string }) {
  const clientId = profile.id;
  const notes = profile.nutritionNotes;
  const [target, history, points, plan] = await Promise.all([
    currentTarget(clientId, today),
    db.nutritionTarget.findMany({ where: { clientId }, orderBy: [{ effectiveDay: "desc" }, { createdAt: "desc" }], take: 20 }),
    loadDayPoints(clientId, today, 35),
    activePlan(clientId),
  ]);

  // Weight: a 7-day average when they weigh in often, else their latest weigh-in.
  const weeks = points.filter((p) => p.day >= addDays(today, -6) && p.weightKg !== null).map((p) => p.weightKg!);
  const lastLog =
    [...points].reverse().find((p) => p.weightKg !== null) ??
    (await db.dailyLog.findFirst({ where: { clientId, weightKg: { not: null } }, orderBy: { day: "desc" }, select: { day: true, weightKg: true } }));
  const round1 = (n: number) => Math.round(n * 10) / 10;
  const weight =
    weeks.length >= 3
      ? { kg: round1(weeks.reduce((a, b) => a + b, 0) / weeks.length), note: `Average of their last ${weeks.length} weigh-ins this week.` }
      : lastLog?.weightKg
        ? {
            kg: round1(lastLog.weightKg),
            note: `Their latest weigh-in, ${relativeDayInline(lastLog.day, today)}${lastLog.day < addDays(today, -14) ? ". Check it's still right." : "."}`,
          }
        : null;

  // Steps: the last 14 full days (today isn't over yet).
  const stepLogs = points.filter((p) => p.day >= addDays(today, -14) && p.day < today && p.steps).map((p) => p.steps!);
  const avgSteps = stepLogs.length >= 5 ? Math.round(stepLogs.reduce((a, b) => a + b, 0) / stepLogs.length) : null;
  const age = profile.birthYear ? Number(today.slice(0, 4)) - profile.birthYear : null;

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <NutritionPlanner
        key={clientId}
        energy={{
          clientId,
          stats: { sex: profile.sex, age, heightCm: profile.heightCm, bodyFatPct: profile.bodyFatPct, activityLevel: profile.activityLevel },
          weight,
          avgSteps,
          stepDays: stepLogs.length,
          sessions: plannedPerWeek(plan, today),
          logs: maintenanceFromLogs(points, today),
          goal: profile.goal,
        }}
        macro={{ clientId, current: target, today }}
      />
      <div className="space-y-4">
        <Card>
          <CardTitle eyebrow="Shown on their Nutrition page" title="Nutrition plan" />
          <ActionForm action={saveNutritionNotesAction} className="space-y-3">
            <input type="hidden" name="clientId" value={clientId} />
            <textarea className="field min-h-40" name="nutritionNotes" defaultValue={notes} placeholder="Meal structure, food swaps, hydration, alcohol guidance…" aria-label="Nutrition plan" />
            <SubmitButton variant="ghost" className="w-full">Save nutrition plan</SubmitButton>
          </ActionForm>
        </Card>
        <Card>
          <CardTitle title="Target history" />
          {history.length === 0 ? (
            <Empty>No targets set yet.</Empty>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs uppercase tracking-wide text-faint">
                  <th className="py-1 font-medium">From</th><th className="py-1 pl-3 text-right font-medium">Kcal</th><th className="py-1 pl-3 text-right font-medium">P/C/F</th><th className="py-1 pl-3 text-right font-medium">Steps</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/60">
                {history.map((h) => (
                  <tr key={h.id}>
                    <td className="py-2">{fmtDay(h.effectiveDay, { year: true })}</td>
                    <td className="tabular py-2 pl-3 text-right">{fmtNum(h.calories)}</td>
                    <td className="tabular py-2 pl-3 text-right">{h.proteinG}/{h.carbsG}/{h.fatG}</td>
                    <td className="tabular py-2 pl-3 text-right">{fmtNum(h.stepGoal)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      </div>
    </div>
  );
}

async function TasksView({ clientId, today }: { clientId: string; today: string }) {
  const tasks = await db.task.findMany({ where: { clientId, active: true }, orderBy: { createdAt: "desc" }, include: { completions: { orderBy: { day: "desc" }, take: 400 } } });
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <Card>
        <CardTitle title="Assign a task" />
        <ActionForm action={addTaskAction} resetOnSuccess className="space-y-3">
          <input type="hidden" name="clientId" value={clientId} />
          <Field label="Task"><input className="field" name="title" placeholder="e.g. Drink 3L of water" required /></Field>
          <Field label="Details (optional)"><input className="field" name="notes" /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Repeats">
              <select className="field" name="frequency" defaultValue="ONCE">
                <option value="ONCE">Once</option><option value="DAILY">Every day</option><option value="WEEKLY">Every week</option>
              </select>
            </Field>
            <Field label="Due (one-off)"><input className="field" type="date" name="dueDay" /></Field>
          </div>
          <SubmitButton className="w-full">Assign task</SubmitButton>
        </ActionForm>
      </Card>
      <Card>
        <CardTitle title="Active tasks" />
        {tasks.length === 0 ? <Empty>No active tasks.</Empty> : (
          <ul className="divide-y divide-line/60">
            {tasks.map((t) => (
              <li key={t.id} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <div className="font-semibold [overflow-wrap:anywhere]">{t.title}</div>
                  {(() => {
                    const due = t.frequency === "ONCE" && !t.completions.length && t.dueDay ? dueLabel(t.dueDay, today) : null;
                    return (
                      <div className={cx("text-xs", due?.overdue ? "font-semibold text-warn" : "text-mute")}>
                        {t.frequency === "ONCE" ? (t.completions.length ? "Done" : due ? due.text : "One-off") : t.frequency === "DAILY"
                          ? `Daily · done ${t.completions.filter((c) => c.day >= addDays(today, -6)).length} of the last 7 days`
                          : `Weekly · done ${t.completions.filter((c) => c.day >= addDays(startOfWeek(today), -42)).length} of the last 7 weeks`}
                        {(() => {
                          if (t.frequency === "ONCE") return null;
                          const unit = t.frequency === "DAILY" ? "day" : "week";
                          const n = streak(t.completions.map((c) => c.day), today, unit);
                          return n >= 2 ? <span className="font-semibold text-gold"> · {n} {unit}s in a row</span> : null;
                        })()}
                      </div>
                    );
                  })()}
                </div>
                <form action={archiveTaskAction}>
                  <input type="hidden" name="id" value={t.id} />
                  <button className="min-h-11 shrink-0 px-1 text-xs text-mute hover:text-warn">Remove</button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

async function LogsView({ clientId, today }: { clientId: string; today: string }) {
  const foodEntries = await db.foodEntry.findMany({
    where: { clientId, day: { gte: addDays(today, -6) } },
    orderBy: [{ day: "desc" }, { createdAt: "asc" }],
  });
  const foodDays = [...new Set(foodEntries.map((e) => e.day))];
  const [points, workouts] = await Promise.all([
    loadDayPoints(clientId, today, 30),
    db.workoutLog.findMany({ where: { clientId }, orderBy: [{ day: "desc" }, { createdAt: "desc" }], take: 20, include: { sets: { orderBy: { setNumber: "asc" } } } }),
  ]);
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <Card className="lg:col-span-2">
        <CardTitle eyebrow="Last 7 days" title="Food diary" />
        {foodDays.length === 0 ? (
          <Empty>No foods logged in the last 7 days. If they track in another app, their daily totals are in Daily logs below.</Empty>
        ) : (
          <div className="space-y-2">
            {foodDays.map((d, i) => {
              const items = foodEntries.filter((e) => e.day === d);
              const kcal = items.reduce((t, e) => t + e.kcal, 0);
              const p = items.reduce((t, e) => t + e.proteinG, 0);
              return (
                <details key={d} open={i === 0} className="rounded-xl border border-line/70">
                  <summary className="flex min-h-12 cursor-pointer list-none flex-wrap items-center justify-between gap-x-3 px-3 py-2">
                    <span className="font-semibold">{fmtDay(d, { weekday: true })}</span>
                    <span className="tabular text-sm text-mute">
                      {fmtNum(kcal)} kcal · {fmtNum(p)} g protein · {plural(items.length, "item")}
                    </span>
                  </summary>
                  <div className="border-t border-line/60 px-3 pb-3">
                    {MEALS.map((m) => {
                      const mi = items.filter((e) => e.meal === m.key);
                      if (!mi.length) return null;
                      return (
                        <div key={m.key} className="mt-3">
                          <div className="eyebrow mb-1">{m.label}</div>
                          <ul className="space-y-1 text-sm">
                            {mi.map((e) => (
                              <li key={e.id} className="flex flex-wrap justify-between gap-x-3">
                                <span className="min-w-0 flex-1 basis-56 [overflow-wrap:anywhere]">
                                  {e.name}
                                  <span className="text-faint">
                                    {e.brand ? ` · ${e.brand}` : ""}
                                    {e.amount ? ` · ${fmtMax(e.amount)} ${e.unit}` : ""}
                                  </span>
                                </span>
                                <span className="tabular ml-auto shrink-0 text-mute">
                                  {fmtNum(e.kcal)} kcal · P{fmtNum(e.proteinG)} C{fmtNum(e.carbsG)} F{fmtNum(e.fatG)}
                                </span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      );
                    })}
                  </div>
                </details>
              );
            })}
          </div>
        )}
      </Card>
      <Card>
        <CardTitle eyebrow="Last 30 days" title="Daily logs" />
        {/* Focusable so the table can be scrolled sideways with the keyboard too. */}
        <div className="-mx-4 overflow-x-auto px-4 focus-visible:outline-2 focus-visible:outline-gold" tabIndex={0} role="region" aria-label="Daily logs, last 30 days">
          <table className="w-full min-w-[460px] text-sm">
            <thead><tr className="text-left text-xs uppercase tracking-wide text-faint"><th className="py-1 font-medium">Day</th><th className="py-1 text-right font-medium">Kcal</th><th className="py-1 text-right font-medium">P/C/F</th><th className="py-1 text-right font-medium">Steps</th><th className="py-1 text-right font-medium">Kg</th></tr></thead>
            <tbody className="divide-y divide-line/60">
              {[...points].reverse().map((p) => {
                const t = p.target;
                const off = t && p.calories !== null && Math.abs(p.calories - t.calories) > t.calories * 0.1;
                return (
                  <tr key={p.day}>
                    <td className="py-2">{fmtDay(p.day, { weekday: true })}</td>
                    <td className={cx("tabular py-2 text-right", off && "text-warn")}>{fmtNum(p.calories)}</td>
                    <td className="tabular py-2 text-right">{p.proteinG === null && p.carbsG === null && p.fatG === null ? "–" : `${p.proteinG ?? "–"}/${p.carbsG ?? "–"}/${p.fatG ?? "–"}`}</td>
                    <td className="tabular py-2 text-right">{fmtNum(p.steps)}</td>
                    <td className="tabular py-2 text-right">{fmtNum(p.weightKg, 1)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
      <Card>
        <CardTitle eyebrow="Most recent 20" title="Workout logs" />
        {workouts.length === 0 ? <Empty>No workouts logged yet.</Empty> : (
          <ul className="divide-y divide-line/60">
            {workouts.map((w) => {
              const byEx = new Map<string, string[]>();
              for (const s of w.sets) byEx.set(s.exerciseName, [...(byEx.get(s.exerciseName) ?? []), `${s.weightKg}×${s.reps}`]);
              return (
                <li key={w.id} className="py-3">
                  <div className="flex justify-between gap-3"><span className="min-w-0 font-semibold">{w.name}</span><span className="shrink-0 text-sm text-mute">{fmtDay(w.day, { weekday: true })}</span></div>
                  <ul className="mt-1 space-y-0.5 text-xs">
                    {[...byEx.entries()].map(([n, s]) => <li key={n} className="flex justify-between gap-3"><span className="text-mute">{n}</span><span className="tabular">{s.join("  ")}</span></li>)}
                  </ul>
                  {w.notes && <p className="mt-1 text-xs italic text-mute">“{w.notes}”</p>}
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}

async function CheckInsView({ clientId, base }: { clientId: string; base: string }) {
  const list = await db.checkIn.findMany({ where: { clientId }, orderBy: { createdAt: "desc" }, include: { replies: { where: { author: { role: "COACH" } }, select: { id: true } } } });
  return (
    <Card>
      <CardTitle title="All check-ins" />
      {list.length === 0 ? <Empty>No check-ins yet.</Empty> : (
        <ul className="divide-y divide-line/60">
          {list.map((c) => (
            <li key={c.id}>
              <Link href={`${base}?view=overview&checkin=${c.id}`} className="flex min-h-14 items-center justify-between gap-3 py-2">
                <div>
                  <div className="font-semibold">{fmtDay(c.day, { weekday: true, year: true })}</div>
                  <div className="text-xs text-mute">{c.type === "WEEKLY" ? "Weekly" : "Monthly"}{c.bodyWeightKg !== null && ` · ${c.bodyWeightKg} kg`} · energy {c.energy}/5</div>
                </div>
                {c.replies.length ? <Badge tone="gold">Replied</Badge> : <Badge tone="good">Needs reply</Badge>}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

async function ProfileView({ profile }: { profile: Awaited<ReturnType<typeof requireCoachedClient>>["profile"] }) {
  const lead = await db.lead.findUnique({ where: { clientId: profile.id } });
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      {lead && (
        <Card className="lg:col-span-2">
          <details>
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3">
              <span>
                <span className="eyebrow block">From the website</span>
                <span className="font-display text-xl uppercase">Their application</span>
              </span>
              <span className="text-sm text-gold">Show</span>
            </summary>
            <div className="mt-4">
              <LeadAnswers lead={lead} />
            </div>
          </details>
        </Card>
      )}
      <Card>
        <CardTitle title="Coaching setup" />
        <ActionForm action={saveProfileAction} className="space-y-3">
          <input type="hidden" name="clientId" value={profile.id} />
          <Field label="Goal">
            <select className="field" name="goal" defaultValue={profile.goal}>
              {Object.entries(GOAL_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </Field>
          <Field label="Goal weight (kg)" hint="Optional. Shown as a line on their weight chart, with how far they have to go.">
            <input className="field tabular" name="goalWeightKg" inputMode="decimal" defaultValue={profile.goalWeightKg ?? ""} placeholder="e.g. 78" />
          </Field>
          <div className="grid grid-cols-3 gap-3">
            <Field label="Check-ins">
              <select className="field" name="checkInFrequency" defaultValue={profile.checkInFrequency}>
                <option value="WEEKLY">Weekly</option><option value="MONTHLY">Monthly</option>
              </select>
            </Field>
            <Field label="Weekly on">
              <select className="field" name="checkInWeekday" defaultValue={profile.checkInWeekday}>
                {WEEKDAY_NAMES.map((d, i) => <option key={d} value={i}>{d.slice(0, 3)}</option>)}
              </select>
            </Field>
            <Field label="Monthly on day">
              <input className="field tabular" name="checkInMonthDay" inputMode="numeric" defaultValue={profile.checkInMonthDay} />
            </Field>
          </div>
          <Field label="Private coach notes (client can't see these)">
            <textarea className="field min-h-28" name="coachNotes" defaultValue={profile.coachNotes} placeholder="Injuries, preferences, context…" />
          </Field>
          <label className="flex min-h-11 items-center gap-3">
            <input type="checkbox" name="active" defaultChecked={profile.active} className="h-5 w-5 accent-[#d4af37]" />
            <span>Active client</span>
          </label>
          <SubmitButton className="w-full">Save</SubmitButton>
        </ActionForm>
      </Card>
      <Card className="h-fit">
        <CardTitle eyebrow="Account" title="Consent &amp; login" />
        <p className="mb-3 text-sm text-mute">
          {profile.healthConsentAt
            ? `Health data consent given ${fmtDay(profile.healthConsentAt.toISOString().slice(0, 10), { year: true })}.`
            : "No health data consent recorded (account created before the consent box was added)."}{" "}
          {profile.termsAcceptedAt
            ? `Terms accepted ${fmtDay(profile.termsAcceptedAt.toISOString().slice(0, 10), { year: true })}.`
            : "No terms acceptance recorded."}
        </p>
        <p className="mb-3 text-sm text-mute">Forgot their password? Create a one-time reset link and send it to them.</p>
        <LinkActionForm action={createResetLinkAction} submitLabel="Create reset link" name={profile.user.name} purpose="reset">
          <input type="hidden" name="clientId" value={profile.id} />
        </LinkActionForm>
      </Card>
      <Card className="h-fit lg:col-start-2">
        <CardTitle eyebrow="Their data" title="Download or delete" />
        <p className="mb-3 text-sm text-mute">
          Download a copy of everything stored about {profile.user.name.split(" ")[0]}, including your private notes. Use this if they ask
          for their data.
        </p>
        <a
          href={`/api/export/client/${profile.id}`}
          className="flex min-h-12 w-full items-center justify-center rounded-xl border border-line bg-char-2 px-5 font-semibold hover:border-gold/60"
        >
          Download their data (.zip)
        </a>
        <div className="mt-6 rounded-xl border border-warn/40 p-4" data-slide-back>
          <h3 className="font-semibold text-warn">Delete client permanently</h3>
          <p className="mt-1 text-sm text-mute">
            Deletes their account, logs, check-ins, measurements and progress photos. This can&apos;t be undone. Download their data
            first if you need to keep a copy.
          </p>
          <ActionForm action={deleteClientAction} className="mt-3 space-y-3">
            <input type="hidden" name="clientId" value={profile.id} />
            <Field label="Type DELETE to confirm">
              <input className="field" name="confirm" autoComplete="off" autoCapitalize="characters" required />
            </Field>
            <SubmitButton variant="danger" pendingText="Deleting…" className="w-full">
              Delete {profile.user.name} permanently
            </SubmitButton>
          </ActionForm>
        </div>
      </Card>
    </div>
  );
}

async function MessagesView({ clientId, firstName }: { clientId: string; firstName: string }) {
  const coach = await requireCoach();
  const initial = await loadThread(clientId, coach.id);
  await markThreadRead(clientId, coach.id);
  return (
    <Card>
      <CardTitle eyebrow="Private" title={`Messages with ${firstName}`} />
      <p className="-mt-2 mb-4 text-sm text-mute">Only you and {firstName} can see these. They get a phone notification when you send one.</p>
      <MessageThread initial={initial} clientId={clientId} otherName={firstName} emptyText={`No messages yet. Say hi to ${firstName}, or send a voice note.`} />
    </Card>
  );
}
