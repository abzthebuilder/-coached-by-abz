"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { siteUrl } from "@/lib/request-url";
import { after } from "next/server";
import { sendPush } from "@/lib/push";
import { emailEnabled, sendEmail } from "@/lib/email";
import { emails } from "@/lib/email-templates";
import { z } from "zod";
import { db } from "@/lib/db";
import { randomToken, requireCoach, requireCoachedClient, sha256 } from "@/lib/auth";
import { isDay, todayIn } from "@/lib/dates";
import { fail, InputError, num, reqNum, text } from "@/lib/parse";
import { ACTIVITY, type ActivityKey, type Sex } from "@/lib/energy";
import { cleanDays, DAYS, MAX_BLOCK_WEEKS } from "@/lib/programme";
import { calculateMacros } from "@/lib/macros";
import { isSafeHttpUrl } from "@/lib/settings";
import { parseShortcutLink } from "@/lib/shortcut-link";
import { deleteObject } from "@/lib/storage";
import { readVoiceNote, saveVoiceNote } from "@/lib/audio";
import type { FormState } from "@/components/form";

const baseUrl = siteUrl;

// ---------- Invites & accounts ----------

/** Creates a single-use invite (14 days), emails it if email is on, and returns the link. Older invites for the email stop working. */
async function issueInvite(coachId: string, name: string, email: string) {
  const token = randomToken();
  await db.authToken.updateMany({
    where: { email, kind: "INVITE", usedAt: null },
    data: { expiresAt: new Date() },
  });
  await db.authToken.create({
    data: { tokenHash: sha256(token), kind: "INVITE", email, name, coachId, expiresAt: new Date(Date.now() + 14 * 86400000) },
  });
  const link = `${await baseUrl()}/invite/${token}`;
  const emailed = emailEnabled() && (await sendEmail(emails.invite(email, name, link)));
  return { link, emailed };
}

export async function createInviteAction(_: FormState, fd: FormData): Promise<FormState> {
  const coach = await requireCoach();
  const name = text(fd, "name", 120);
  const email = text(fd, "email", 200).toLowerCase();
  if (!name) return { error: "Enter the client's name." };
  if (!z.string().email().safeParse(email).success) return { error: "Enter a valid email address." };
  if (await db.user.findUnique({ where: { email } })) return { error: "Someone already has an account with that email." };
  const { link, emailed } = await issueInvite(coach.id, name, email);
  revalidatePath("/coach");
  return {
    ok: true,
    message: emailed
      ? `Invite emailed to ${email}. You can also copy the link below. It works once and expires in 14 days.`
      : `Invite created for ${name}. It works once and expires in 14 days.`,
    link,
  };
}

export async function revokeInviteAction(fd: FormData) {
  const coach = await requireCoach();
  await db.authToken.updateMany({ where: { id: text(fd, "id", 64), coachId: coach.id, usedAt: null }, data: { expiresAt: new Date() } });
  revalidatePath("/coach");
}

export async function createResetLinkAction(_: FormState, fd: FormData): Promise<FormState> {
  const { coach, profile } = await requireCoachedClient(text(fd, "clientId", 64));
  const token = randomToken();
  await db.authToken.create({
    data: {
      tokenHash: sha256(token),
      kind: "RESET",
      email: profile.user.email,
      name: profile.user.name,
      coachId: coach.id,
      userId: profile.userId,
      expiresAt: new Date(Date.now() + 2 * 86400000),
    },
  });
  const link = `${await baseUrl()}/reset/${token}`;
  const emailed = emailEnabled() && (await sendEmail(emails.reset(profile.user.email, profile.user.name, link, 48)));
  return {
    ok: true,
    message: emailed
      ? `Reset link emailed to ${profile.user.email}. You can also copy it below. It works once and expires in 48 hours.`
      : "Reset link created. It works once and expires in 48 hours.",
    link,
  };
}

export async function saveSiteLinksAction(_: FormState, fd: FormData): Promise<FormState> {
  await requireCoach();
  const applyMode = fd.get("applyMode") === "tally" ? "tally" : "builtin";
  const tallyUrl = text(fd, "tallyUrl", 500);
  if (applyMode === "tally" && !isSafeHttpUrl(tallyUrl)) return { error: "Paste your Tally link (starting https://) to use Tally." };
  if (tallyUrl && !isSafeHttpUrl(tallyUrl)) return { error: "The Tally link must start with https://" };
  const set = (key: string, value: string) => db.siteSetting.upsert({ where: { key }, create: { key, value }, update: { value } });
  await db.$transaction([set("applyMode", applyMode), set("tallyUrl", tallyUrl)]);
  revalidatePath("/", "layout");
  return {
    ok: true,
    message: applyMode === "builtin" ? "Apply buttons now open your own application form." : "Apply buttons now open your Tally form.",
  };
}

export async function saveIntakeAction(_: FormState, fd: FormData): Promise<FormState> {
  await requireCoach();
  const intake = fd.get("intake") === "waitlist" ? "waitlist" : "open";
  await db.siteSetting.upsert({ where: { key: "intake" }, create: { key: "intake", value: intake }, update: { value: intake } });
  revalidatePath("/", "layout");
  return {
    ok: true,
    message: intake === "open" ? "The website now says you're taking new clients." : "The website now says you're full, with a waitlist open.",
  };
}

export async function saveStepsShortcutAction(_: FormState, fd: FormData): Promise<FormState> {
  await requireCoach();
  const r = parseShortcutLink(text(fd, "shortcutUrl", 500));
  if (!r.ok) return { error: "That isn't a Shortcut link. In the Shortcuts app, tap Share, then Copy iCloud Link, and paste it here." };
  if (r.url) await db.siteSetting.upsert({ where: { key: "stepsShortcutUrl" }, create: { key: "stepsShortcutUrl", value: r.url }, update: { value: r.url } });
  else await db.siteSetting.deleteMany({ where: { key: "stepsShortcutUrl" } });
  revalidatePath("/app/account");
  revalidatePath("/coach/settings");
  return { ok: true, message: r.url ? "Saved. Clients now see an Add the Shortcut button." : "Removed. Clients see the build-it-yourself steps again." };
}

// ---------- Templates ----------

const exercisesSchema = z
  .array(
    z.object({
      name: z.string().trim().min(1, "Every exercise needs a name").max(120),
      sets: z.number().int().min(1).max(20),
      reps: z.string().trim().min(1, "Every exercise needs reps").max(30),
      notes: z.string().max(1000).default(""),
    }),
  )
  .max(40);

function parseExercises(fd: FormData) {
  try {
    const r = exercisesSchema.safeParse(JSON.parse(String(fd.get("exercises") ?? "[]")));
    if (!r.success) throw new InputError(r.error.issues[0]?.message ?? "Check the exercises.");
    return r.data;
  } catch (e) {
    if (e instanceof InputError) throw e;
    throw new InputError("Check the exercises.");
  }
}

export async function createTemplateAction(fd: FormData) {
  const coach = await requireCoach();
  const t = await db.workoutTemplate.create({ data: { coachId: coach.id, name: text(fd, "name", 120) || "New workout" } });
  redirect(`/coach/templates/${t.id}`);
}

export async function saveTemplateAction(_: FormState, fd: FormData): Promise<FormState> {
  const coach = await requireCoach();
  try {
    const id = text(fd, "id", 64);
    const t = await db.workoutTemplate.findFirst({ where: { id, coachId: coach.id } });
    if (!t) throw new InputError("Template not found.");
    const name = text(fd, "name", 120);
    if (!name) throw new InputError("Name the workout.");
    const ex = parseExercises(fd);
    await db.$transaction([
      db.templateExercise.deleteMany({ where: { templateId: id } }),
      db.workoutTemplate.update({
        where: { id },
        data: { name, focus: text(fd, "focus", 120), notes: text(fd, "notes", 2000), exercises: { create: ex.map((e, i) => ({ ...e, order: i })) } },
      }),
    ]);
  } catch (e) {
    return fail(e);
  }
  revalidatePath("/coach/templates", "layout");
  return { ok: true, message: "Template saved." };
}

export async function deleteTemplateAction(fd: FormData) {
  const coach = await requireCoach();
  await db.workoutTemplate.deleteMany({ where: { id: text(fd, "id", 64), coachId: coach.id } });
  redirect("/coach/templates");
}

// ---------- Training plans ----------

const planPath = (clientId: string, blockId?: string) => `/coach/clients/${clientId}?view=plan${blockId ? `&block=${blockId}` : ""}`;

async function ownedPlan(planId: string, coachId: string) {
  const plan = await db.trainingPlan.findFirst({ where: { id: planId, client: { coachId } } });
  if (!plan) throw new InputError("Plan not found.");
  return plan;
}

async function ownedBlock(blockId: string, coachId: string) {
  const block = await db.planBlock.findFirst({ where: { id: blockId, plan: { client: { coachId } } }, include: { plan: true } });
  if (!block) throw new InputError("Block not found.");
  return block;
}

const weeksField = (fd: FormData) => reqNum(fd, "weeks", "Weeks", { min: 1, max: MAX_BLOCK_WEEKS, int: true });

function startField(fd: FormData, fallback: string): string {
  const d = text(fd, "startDay", 10);
  if (!d) return fallback;
  if (!isDay(d)) throw new InputError("Choose the day week 1 starts.");
  return d;
}

/** Numbers a plan's blocks 0, 1, 2… in their current order, so moves and removals leave no gaps. */
async function renumberBlocks(planId: string) {
  const blocks = await db.planBlock.findMany({ where: { planId }, orderBy: { order: "asc" }, select: { id: true } });
  await db.$transaction(blocks.map((b, i) => db.planBlock.update({ where: { id: b.id }, data: { order: i } })));
  return blocks.map((b) => b.id);
}

export async function createPlanAction(_: FormState, fd: FormData): Promise<FormState> {
  const { profile } = await requireCoachedClient(text(fd, "clientId", 64));
  try {
    const name = text(fd, "name", 120);
    if (!name) throw new InputError("Name the plan.");
    const startDay = startField(fd, todayIn(profile.user.timezone));
    const weeks = weeksField(fd);
    await db.$transaction([
      db.trainingPlan.updateMany({ where: { clientId: profile.id, active: true }, data: { active: false } }),
      db.trainingPlan.create({
        data: { clientId: profile.id, name, startDay, notes: text(fd, "notes", 2000), blocks: { create: { order: 0, name: text(fd, "blockName", 60), weeks } } },
      }),
    ]);
  } catch (e) {
    return fail(e);
  }
  revalidatePath(`/coach/clients/${profile.id}`, "layout");
  return { ok: true, message: "New plan created and set as active." };
}

export async function updatePlanAction(_: FormState, fd: FormData): Promise<FormState> {
  const coach = await requireCoach();
  try {
    const plan = await ownedPlan(text(fd, "planId", 64), coach.id);
    await db.trainingPlan.update({
      where: { id: plan.id },
      data: { name: text(fd, "name", 120) || plan.name, notes: text(fd, "notes", 2000), startDay: startField(fd, plan.startDay) },
    });
    revalidatePath(`/coach/clients/${plan.clientId}`, "layout");
  } catch (e) {
    return fail(e);
  }
  return { ok: true, message: "Plan updated." };
}

export async function addBlockAction(fd: FormData) {
  const coach = await requireCoach();
  const plan = await ownedPlan(text(fd, "planId", 64), coach.id);
  const order = await db.planBlock.count({ where: { planId: plan.id } });
  const block = await db.planBlock.create({ data: { planId: plan.id, order, weeks: 4 } });
  revalidatePath(`/coach/clients/${plan.clientId}`, "layout");
  redirect(planPath(plan.clientId, block.id));
}

export async function saveBlockAction(_: FormState, fd: FormData): Promise<FormState> {
  const coach = await requireCoach();
  try {
    const block = await ownedBlock(text(fd, "blockId", 64), coach.id);
    await db.planBlock.update({ where: { id: block.id }, data: { name: text(fd, "name", 60), weeks: weeksField(fd) } });
    revalidatePath(`/coach/clients/${block.plan.clientId}`, "layout");
  } catch (e) {
    return fail(e);
  }
  return { ok: true, message: "Block saved." };
}

/** Copies a block and all its workouts straight after it, so the next phase can be tweaked from it. */
export async function copyBlockAction(fd: FormData) {
  const coach = await requireCoach();
  const block = await db.planBlock.findFirst({
    where: { id: text(fd, "blockId", 64), plan: { client: { coachId: coach.id } } },
    include: { plan: true, workouts: { orderBy: { order: "asc" }, include: { exercises: { orderBy: { order: "asc" } } } } },
  });
  if (!block) return;
  const base = await db.planWorkout.count({ where: { planId: block.planId } });
  const copy = await db.$transaction(async (tx) => {
    await tx.planBlock.updateMany({ where: { planId: block.planId, order: { gt: block.order } }, data: { order: { increment: 1 } } });
    return tx.planBlock.create({
      data: {
        planId: block.planId,
        order: block.order + 1,
        name: block.name ? `${block.name} (copy)`.slice(0, 60) : "",
        weeks: block.weeks,
        workouts: {
          create: block.workouts.map((w, i) => ({
            planId: block.planId,
            order: base + i,
            days: w.days,
            name: w.name,
            focus: w.focus,
            notes: w.notes,
            exercises: { create: w.exercises.map(({ name, sets, reps, notes, order }) => ({ name, sets, reps, notes, order })) },
          })),
        },
      },
    });
  });
  revalidatePath(`/coach/clients/${block.plan.clientId}`, "layout");
  redirect(planPath(block.plan.clientId, copy.id));
}

export async function moveBlockAction(fd: FormData) {
  const coach = await requireCoach();
  const block = await db.planBlock.findFirst({ where: { id: text(fd, "blockId", 64), plan: { client: { coachId: coach.id } } }, include: { plan: true } });
  if (!block) return;
  const ids = await renumberBlocks(block.planId);
  const i = ids.indexOf(block.id);
  const j = i + (text(fd, "dir", 8) === "up" ? -1 : 1);
  if (j >= 0 && j < ids.length) {
    await db.$transaction([
      db.planBlock.update({ where: { id: ids[i] }, data: { order: j } }),
      db.planBlock.update({ where: { id: ids[j] }, data: { order: i } }),
    ]);
  }
  revalidatePath(`/coach/clients/${block.plan.clientId}`, "layout");
  redirect(planPath(block.plan.clientId, block.id));
}

/** Removes a block and its workouts. Logged workouts are kept (they just lose the link). A plan keeps at least one block. */
export async function removeBlockAction(fd: FormData) {
  const coach = await requireCoach();
  const block = await db.planBlock.findFirst({ where: { id: text(fd, "blockId", 64), plan: { client: { coachId: coach.id } } }, include: { plan: true } });
  if (!block) return;
  if ((await db.planBlock.count({ where: { planId: block.planId } })) > 1) {
    await db.planBlock.delete({ where: { id: block.id } });
    await renumberBlocks(block.planId);
  }
  revalidatePath(`/coach/clients/${block.plan.clientId}`, "layout");
  redirect(planPath(block.plan.clientId));
}

export async function addWorkoutToPlanAction(fd: FormData) {
  const coach = await requireCoach();
  const block = await db.planBlock.findFirst({
    where: { id: text(fd, "blockId", 64), plan: { client: { coachId: coach.id } } },
    include: { plan: true, workouts: { select: { days: true } } },
  });
  if (!block) return;
  const templateId = text(fd, "templateId", 64);
  const order = await db.planWorkout.count({ where: { planId: block.planId } });
  // Goes on the first free day of the week; the coach can change it.
  const used = new Set(block.workouts.flatMap((w) => w.days));
  const free = DAYS.find((d) => !used.has(d));
  const base = { planId: block.planId, blockId: block.id, order, days: free ? [free] : [] };
  let id: string;
  if (templateId) {
    const t = await db.workoutTemplate.findFirst({
      where: { id: templateId, coachId: coach.id },
      include: { exercises: { orderBy: { order: "asc" } } },
    });
    if (!t) return;
    // Templates are copied, so editing a template later doesn't change plans already assigned.
    ({ id } = await db.planWorkout.create({
      data: {
        ...base,
        name: t.name,
        focus: t.focus,
        notes: t.notes,
        exercises: { create: t.exercises.map(({ name, sets, reps, notes, order }) => ({ name, sets, reps, notes, order })) },
      },
    }));
  } else {
    ({ id } = await db.planWorkout.create({ data: { ...base, name: `Workout ${block.workouts.length + 1}` } }));
  }
  revalidatePath(`/coach/clients/${block.plan.clientId}`, "layout");
  redirect(`${planPath(block.plan.clientId, block.id)}&open=${id}#w-${id}`);
}

export async function savePlanWorkoutAction(_: FormState, fd: FormData): Promise<FormState> {
  const coach = await requireCoach();
  try {
    const id = text(fd, "id", 64);
    const pw = await db.planWorkout.findFirst({ where: { id, plan: { client: { coachId: coach.id } } }, include: { plan: true } });
    if (!pw) throw new InputError("Workout not found.");
    const name = text(fd, "name", 120);
    if (!name) throw new InputError("Name the workout.");
    const ex = parseExercises(fd);
    await db.$transaction([
      db.planExercise.deleteMany({ where: { planWorkoutId: id } }),
      db.planWorkout.update({
        where: { id },
        data: {
          name,
          focus: text(fd, "focus", 120),
          days: cleanDays(fd.getAll("days")),
          notes: text(fd, "notes", 2000),
          exercises: { create: ex.map((e, i) => ({ ...e, order: i })) },
        },
      }),
    ]);
    revalidatePath(`/coach/clients/${pw.plan.clientId}`, "layout");
  } catch (e) {
    return fail(e);
  }
  return { ok: true, message: "Workout saved." };
}

export async function removePlanWorkoutAction(fd: FormData) {
  const coach = await requireCoach();
  const pw = await db.planWorkout.findFirst({
    where: { id: text(fd, "id", 64), plan: { client: { coachId: coach.id } } },
    include: { plan: true },
  });
  if (!pw) return;
  await db.planWorkout.delete({ where: { id: pw.id } });
  revalidatePath(`/coach/clients/${pw.plan.clientId}`, "layout");
  redirect(planPath(pw.plan.clientId, pw.blockId));
}

// ---------- Nutrition targets ----------

export async function saveTargetsAction(_: FormState, fd: FormData): Promise<FormState> {
  const { coach, profile } = await requireCoachedClient(text(fd, "clientId", 64));
  try {
    const calories = reqNum(fd, "calories", "Calories", { min: 800, max: 8000, int: true });
    const proteinG = reqNum(fd, "proteinG", "Protein", { min: 0, max: 600, int: true });
    const fatG = reqNum(fd, "fatG", "Fat", { min: 0, max: 400, int: true });
    const stepGoal = reqNum(fd, "stepGoal", "Step goal", { min: 0, max: 50000, int: true });
    // Carbs are always recalculated here; the browser's number is only a preview.
    const m = calculateMacros({ calories, proteinG, fatG });
    if (m.errors.length) throw new InputError(m.errors[0]);
    const today = todayIn(profile.user.timezone || coach.timezone);
    const effectiveDay = text(fd, "effectiveDay", 10) || today;
    if (!isDay(effectiveDay)) throw new InputError("Choose a valid start date.");
    await db.nutritionTarget.create({
      data: { clientId: profile.id, calories, proteinG, fatG, carbsG: m.carbsG, stepGoal, effectiveDay },
    });
  } catch (e) {
    return fail(e);
  }
  revalidatePath(`/coach/clients/${profile.id}`, "layout");
  return { ok: true, message: "Targets saved to the client's profile." };
}

/** Saves the body stats behind the maintenance calculator. Blank fields are cleared. */
export async function saveBodyStatsAction(_: FormState, fd: FormData): Promise<FormState> {
  const { profile } = await requireCoachedClient(text(fd, "clientId", 64));
  try {
    const sex = text(fd, "sex", 10);
    const activity = text(fd, "activityLevel", 20);
    const age = num(fd, "age", "Age", { min: 13, max: 100, int: true });
    const heightCm = num(fd, "heightCm", "Height", { min: 120, max: 230 });
    const bodyFatPct = num(fd, "bodyFatPct", "Body fat", { min: 3, max: 60 });
    if (sex && sex !== "MALE" && sex !== "FEMALE") throw new InputError("Choose male or female for the formula.");
    if (activity && !ACTIVITY.some((a) => a.key === activity)) throw new InputError("Choose an activity level.");
    const year = Number(todayIn(profile.user.timezone).slice(0, 4));
    await db.clientProfile.update({
      where: { id: profile.id },
      data: {
        sex: sex ? (sex as Sex) : null,
        birthYear: age === null ? null : year - age,
        heightCm,
        bodyFatPct,
        activityLevel: activity ? (activity as ActivityKey) : null,
      },
    });
  } catch (e) {
    return fail(e);
  }
  revalidatePath(`/coach/clients/${profile.id}`, "layout");
  return { ok: true, message: "Their details are saved." };
}

export async function saveNutritionNotesAction(_: FormState, fd: FormData): Promise<FormState> {
  const { profile } = await requireCoachedClient(text(fd, "clientId", 64));
  await db.clientProfile.update({ where: { id: profile.id }, data: { nutritionNotes: text(fd, "nutritionNotes", 8000) } });
  revalidatePath(`/coach/clients/${profile.id}`, "layout");
  return { ok: true, message: "Nutrition plan saved." };
}

// ---------- Profile, schedule & tasks ----------

const GOALS = ["FAT_LOSS", "MUSCLE_GAIN", "RECOMP", "STRENGTH"] as const;

export async function saveProfileAction(_: FormState, fd: FormData): Promise<FormState> {
  const { profile } = await requireCoachedClient(text(fd, "clientId", 64));
  try {
    const frequency = text(fd, "checkInFrequency") === "MONTHLY" ? "MONTHLY" : "WEEKLY";
    const goal = text(fd, "goal") as (typeof GOALS)[number];
    if (!GOALS.includes(goal)) throw new InputError("Choose a goal.");
    await db.clientProfile.update({
      where: { id: profile.id },
      data: {
        goal,
        checkInFrequency: frequency,
        checkInWeekday: reqNum(fd, "checkInWeekday", "Check-in day", { min: 0, max: 6, int: true }),
        checkInMonthDay: reqNum(fd, "checkInMonthDay", "Day of month", { min: 1, max: 28, int: true }),
        coachNotes: text(fd, "coachNotes", 8000),
        goalWeightKg: num(fd, "goalWeightKg", "Goal weight", { min: 30, max: 300 }),
        active: fd.get("active") === "on",
      },
    });
  } catch (e) {
    return fail(e);
  }
  revalidatePath("/coach", "layout");
  revalidatePath("/app", "layout");
  return { ok: true, message: "Profile saved." };
}

export async function addTaskAction(_: FormState, fd: FormData): Promise<FormState> {
  const { profile } = await requireCoachedClient(text(fd, "clientId", 64));
  const title = text(fd, "title", 200);
  if (!title) return { error: "Write the task." };
  const freq = text(fd, "frequency");
  const frequency = freq === "DAILY" || freq === "WEEKLY" ? freq : "ONCE";
  const dueDay = text(fd, "dueDay", 10);
  await db.task.create({
    data: { clientId: profile.id, title, notes: text(fd, "notes", 1000), frequency, dueDay: isDay(dueDay) ? dueDay : null },
  });
  revalidatePath(`/coach/clients/${profile.id}`, "layout");
  return { ok: true, message: "Task assigned." };
}

export async function archiveTaskAction(fd: FormData) {
  const coach = await requireCoach();
  const task = await db.task.findFirst({ where: { id: text(fd, "id", 64), client: { coachId: coach.id } } });
  if (!task) return;
  await db.task.update({ where: { id: task.id }, data: { active: false } });
  revalidatePath(`/coach/clients/${task.clientId}`, "layout");
}

// ---------- Check-in replies ----------

export async function coachReplyAction(_: FormState, fd: FormData): Promise<FormState> {
  const coach = await requireCoach();
  const checkInId = text(fd, "checkInId", 64);
  const body = text(fd, "body", 8000);
  const ci = await db.checkIn.findFirst({ where: { id: checkInId, client: { coachId: coach.id } }, include: { client: { include: { user: true } } } });
  if (!ci) return { error: "Check-in not found." };
  let audio: { audioKey: string; audioSeconds: number } | null = null;
  try {
    const note = await readVoiceNote(fd);
    if (!body && !note) return { error: "Write a reply or record a voice note first." };
    if (note) audio = { audioKey: await saveVoiceNote(ci.clientId, note), audioSeconds: note.seconds };
  } catch (e) {
    return fail(e);
  }
  await db.checkInReply.create({ data: { checkInId, authorId: coach.id, body, ...audio } });
  if (emailEnabled()) {
    const u = ci.client.user;
    await sendEmail(emails.coachReplied(u.email, u.name, `${await baseUrl()}/app/check-ins/${ci.id}`));
  }
  const clientUserId = ci.client.userId, checkInRef = ci.id;
  after(() =>
    sendPush([{ userId: clientUserId, url: `/app/check-ins/${checkInRef}` }], {
      title: "ABZ replied to your check-in",
      body: "Tap to read it.",
      tag: `checkin-${checkInRef}`,
    }),
  );
  revalidatePath("/coach", "layout");
  return { ok: true, message: "Reply sent." };
}

// ---------- Delete a client and all their data ----------

export async function deleteClientAction(_: FormState, fd: FormData): Promise<FormState> {
  const { profile } = await requireCoachedClient(text(fd, "clientId", 64));
  if (text(fd, "confirm", 20) !== "DELETE") return { error: "Type DELETE in capitals to confirm." };
  const photos = await db.progressPhoto.findMany({ where: { clientId: profile.id }, select: { storageKey: true } });
  const chatPhotos = await db.communityMessage.findMany({ where: { authorId: profile.userId, imageKey: { not: null } }, select: { imageKey: true } });
  const voiceNotes = [
    ...(await db.directMessage.findMany({ where: { clientId: profile.id, audioKey: { not: null } }, select: { audioKey: true } })),
    ...(await db.checkInReply.findMany({ where: { checkIn: { clientId: profile.id }, audioKey: { not: null } }, select: { audioKey: true } })),
  ];
  await db.$transaction([
    db.authToken.deleteMany({ where: { OR: [{ email: profile.user.email }, { userId: profile.userId }] } }),
    // Deleting the user removes their profile, sessions, logs, check-ins, messages, measurements, photo records and tasks.
    db.user.delete({ where: { id: profile.userId } }),
  ]);
  for (const ph of photos) await deleteObject(ph.storageKey);
  for (const ph of chatPhotos) if (ph.imageKey) await deleteObject(ph.imageKey);
  for (const v of voiceNotes) if (v.audioKey) await deleteObject(v.audioKey);
  revalidatePath("/coach", "layout");
  redirect(`/coach?deleted=${encodeURIComponent(profile.user.name)}`);
}

// ---------- Leads (applications) ----------

async function ownedLead(id: string, coachId: string) {
  const lead = await db.lead.findFirst({ where: { id, coachId } });
  if (!lead) throw new InputError("Application not found.");
  return lead;
}

export async function setLeadStatusAction(fd: FormData) {
  const coach = await requireCoach();
  const status = text(fd, "status", 20);
  if (!["NEW", "CONTACTED", "DECLINED"].includes(status)) return;
  const lead = await db.lead.findFirst({ where: { id: text(fd, "id", 64), coachId: coach.id } });
  if (!lead || lead.status === "ACCEPTED") return;
  await db.lead.update({ where: { id: lead.id }, data: { status: status as "NEW" | "CONTACTED" | "DECLINED" } });
  revalidatePath("/coach", "layout");
}

export async function saveLeadNotesAction(_: FormState, fd: FormData): Promise<FormState> {
  const coach = await requireCoach();
  try {
    const lead = await ownedLead(text(fd, "id", 64), coach.id);
    await db.lead.update({ where: { id: lead.id }, data: { coachNotes: text(fd, "coachNotes", 4000) } });
  } catch (e) {
    return fail(e);
  }
  revalidatePath("/coach/leads", "layout");
  return { ok: true, message: "Notes saved." };
}

/** Accepts an applicant: creates their invite (emailed if email is on) and marks them Accepted. */
export async function acceptLeadAction(_: FormState, fd: FormData): Promise<FormState> {
  const coach = await requireCoach();
  try {
    const lead = await ownedLead(text(fd, "id", 64), coach.id);
    if (lead.clientId) throw new InputError("They've already set up their account.");
    if (await db.user.findUnique({ where: { email: lead.email } })) throw new InputError("Someone already has an account with that email.");
    const { link, emailed } = await issueInvite(coach.id, lead.name, lead.email);
    await db.lead.update({ where: { id: lead.id }, data: { status: "ACCEPTED", invitedAt: new Date() } });
    revalidatePath("/coach", "layout");
    return {
      ok: true,
      message: emailed
        ? `Accepted. Invite emailed to ${lead.email}. You can also copy the link below.`
        : "Accepted. Copy the invite link below and send it to them. It works once and expires in 14 days.",
      link,
    };
  } catch (e) {
    return fail(e);
  }
}

export async function deleteLeadAction(fd: FormData) {
  const coach = await requireCoach();
  await db.lead.deleteMany({ where: { id: text(fd, "id", 64), coachId: coach.id, clientId: null } });
  revalidatePath("/coach", "layout");
  redirect("/coach/leads?deleted=1");
}

// ---------- Saved replies ----------

const MAX_SAVED_REPLIES = 50;

/** Saves a reusable check-in reply. "{name}" in the text becomes the client's first name. */
export async function createSavedReplyAction(_: FormState, fd: FormData): Promise<FormState> {
  const coach = await requireCoach();
  const title = text(fd, "title", 60);
  const body = text(fd, "body", 4000);
  if (!title) return { error: "Give it a short name, like “Great week”." };
  if (!body) return { error: "Write the reply to save." };
  if ((await db.savedReply.count({ where: { coachId: coach.id } })) >= MAX_SAVED_REPLIES)
    return { error: `You can keep up to ${MAX_SAVED_REPLIES} saved replies. Delete one in Settings first.` };
  await db.savedReply.create({ data: { coachId: coach.id, title, body } });
  revalidatePath("/coach", "layout");
  return { ok: true, message: "Saved. It's in your saved replies now." };
}

export async function deleteSavedReplyAction(fd: FormData) {
  const coach = await requireCoach();
  await db.savedReply.deleteMany({ where: { id: text(fd, "id", 64), coachId: coach.id } });
  revalidatePath("/coach", "layout");
}
