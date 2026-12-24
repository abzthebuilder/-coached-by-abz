"use server";
import { revalidatePath } from "next/cache";
import crypto from "node:crypto";
import { db } from "@/lib/db";
import { requireClient } from "@/lib/auth";
import { todayIn, startOfWeek } from "@/lib/dates";
import { fail, InputError, logDay, num, rating, text } from "@/lib/parse";
import { normaliseExercise } from "@/lib/metrics";
import { deleteObject, putObject, sniffImage, storageProblem } from "@/lib/storage";
import type { FormState } from "@/components/form";
import { emailEnabled, sendEmail } from "@/lib/email";
import { emails } from "@/lib/email-templates";
import { siteUrl } from "@/lib/request-url";
import { after } from "next/server";
import { sendPush } from "@/lib/push";
import { entryNutrition, recomputeDiaryTotals, resolveFood } from "@/lib/food";
import { isBarcode, isMeal, nutritionFor } from "@/lib/food-math";
import { PHOTO_MAX_ITEMS } from "@/lib/food-photo";
import { z } from "zod";

// Every action here derives the client from the session. None of them accept a client id,
// so one client can never write to another client's records.

/** Emails the coach (if email is set up). Never blocks or fails the client's action. */
async function notifyCoach(coachId: string, build: (base: string) => (to: string) => ReturnType<typeof emails.checkInSubmitted>) {
  if (!emailEnabled()) return;
  const coach = await db.user.findUnique({ where: { id: coachId }, select: { email: true } });
  if (coach) await sendEmail(build(await siteUrl())(coach.email));
}

const DAILY_FIELDS = {
  weightKg: { label: "Body weight", min: 20, max: 400, int: false },
  calories: { label: "Calories", min: 0, max: 15000, int: true },
  proteinG: { label: "Protein", min: 0, max: 1000, int: true },
  carbsG: { label: "Carbs", min: 0, max: 2000, int: true },
  fatG: { label: "Fat", min: 0, max: 1000, int: true },
  steps: { label: "Steps", min: 0, max: 150000, int: true },
} as const;

/** Upserts the day's totals. Only fields present in the form are touched; a blank field clears it. */
export async function logDailyAction(_: FormState, fd: FormData): Promise<FormState> {
  const { user, profile } = await requireClient();
  try {
    const today = todayIn(user.timezone);
    const day = logDay(fd, today);
    const data: Record<string, number | null> = {};
    for (const [key, o] of Object.entries(DAILY_FIELDS)) {
      if (fd.has(key)) data[key] = num(fd, key, o.label, o);
    }
    const existing = await db.dailyLog.findUnique({ where: { clientId_day: { clientId: profile.id, day } } });
    if (existing?.fromDiary) for (const k of ["calories", "proteinG", "carbsG", "fatG"]) delete data[k]; // calculated from the food diary
    if (Object.keys(data).length === 0) throw new InputError("Nothing to save.");
    if (Object.values(data).every((v) => v === null) && fd.get("allowClear") !== "1")
      throw new InputError("Enter at least one number.");
    await db.dailyLog.upsert({
      where: { clientId_day: { clientId: profile.id, day } },
      create: { clientId: profile.id, day, ...data },
      update: data,
    });
    revalidatePath("/app", "layout");
    const what = Object.keys(data).length === 1 && "steps" in data ? "Steps" : "Log";
    return { ok: true, message: `${what} saved for ${day === today ? "today" : day}.` };
  } catch (e) {
    return fail(e);
  }
}

const setsSchema = z
  .array(
    z.object({
      exercise: z.string().trim().min(1).max(120),
      weightKg: z.number().min(0).max(1000),
      reps: z.number().int().min(0).max(200),
    }),
  )
  .max(300);

export async function logWorkoutAction(_: FormState, fd: FormData): Promise<FormState> {
  const { user, profile } = await requireClient();
  try {
    const today = todayIn(user.timezone);
    const day = logDay(fd, today);
    const planWorkoutId = text(fd, "planWorkoutId", 64) || null;
    let name = text(fd, "name", 120);
    if (planWorkoutId) {
      // Must be a workout in one of *this* client's plans.
      const pw = await db.planWorkout.findFirst({ where: { id: planWorkoutId, plan: { clientId: profile.id } } });
      if (!pw) throw new InputError("That workout isn't in your plan.");
      name = pw.name;
    }
    if (!name) throw new InputError("Give the workout a name.");
    let parsed: z.infer<typeof setsSchema>;
    try {
      parsed = setsSchema.parse(JSON.parse(String(fd.get("sets") ?? "[]")));
    } catch {
      throw new InputError("Some sets have invalid numbers. Check the weights and reps.");
    }
    const sets = parsed.filter((s) => s.reps > 0);
    if (sets.length === 0) throw new InputError("Log at least one set with reps.");
    const counters = new Map<string, number>();
    await db.workoutLog.create({
      data: {
        clientId: profile.id,
        planWorkoutId,
        name,
        day,
        notes: text(fd, "notes", 2000),
        sets: {
          create: sets.map((s) => {
            const key = normaliseExercise(s.exercise);
            const n = (counters.get(key) ?? 0) + 1;
            counters.set(key, n);
            return { exerciseName: s.exercise, exerciseKey: key, setNumber: n, weightKg: s.weightKg, reps: s.reps };
          }),
        },
      },
    });
  } catch (e) {
    return fail(e);
  }
  revalidatePath("/app", "layout");
  return { ok: true, message: "Workout saved. Nice work." };
}

export async function deleteWorkoutLogAction(fd: FormData) {
  const { profile } = await requireClient();
  const id = text(fd, "id", 64);
  await db.workoutLog.deleteMany({ where: { id, clientId: profile.id } });
  revalidatePath("/app", "layout");
}

export async function submitCheckInAction(_: FormState, fd: FormData): Promise<FormState> {
  const { user, profile } = await requireClient();
  let checkInId: string;
  try {
    const today = todayIn(user.timezone);
    const bodyWeightKg = num(fd, "bodyWeightKg", "Body weight", { min: 20, max: 400 });
    const created = await db.checkIn.create({
      data: {
        clientId: profile.id,
        type: profile.checkInFrequency,
        day: today,
        bodyWeightKg,
        sleepHours: num(fd, "sleepHours", "Sleep hours", { min: 0, max: 24 }),
        sleepQuality: rating(fd, "sleepQuality", "Sleep quality"),
        energy: rating(fd, "energy", "Energy"),
        trainingRating: rating(fd, "trainingRating", "Training"),
        trainingNotes: text(fd, "trainingNotes"),
        nutritionRating: rating(fd, "nutritionRating", "Nutrition"),
        nutritionNotes: text(fd, "nutritionNotes"),
        wins: text(fd, "wins"),
        struggles: text(fd, "struggles"),
        questions: text(fd, "questions"),
      },
    });
    checkInId = created.id;
    // The check-in weight also counts as today's weigh-in if they haven't logged one.
    if (bodyWeightKg !== null) {
      const existing = await db.dailyLog.findUnique({ where: { clientId_day: { clientId: profile.id, day: today } } });
      if (!existing?.weightKg)
        await db.dailyLog.upsert({
          where: { clientId_day: { clientId: profile.id, day: today } },
          create: { clientId: profile.id, day: today, weightKg: bodyWeightKg },
          update: { weightKg: bodyWeightKg },
        });
    }
  } catch (e) {
    return fail(e);
  }
  await notifyCoach(profile.coachId, (base) => (to) => emails.checkInSubmitted(to, user.name, `${base}/coach/clients/${profile.id}?checkin=${checkInId}`));
  after(() =>
    sendPush([{ userId: profile.coachId, url: `/coach/clients/${profile.id}?checkin=${checkInId}` }], {
      title: "New check-in",
      body: `${user.name} sent their check-in.`,
      tag: `checkin-${checkInId}`,
    }),
  );
  revalidatePath("/app", "layout");
  revalidatePath("/coach", "layout");
  return { ok: true, message: "Check-in sent. Your coach will reply here." };
}

export async function clientReplyAction(_: FormState, fd: FormData): Promise<FormState> {
  const { user, profile } = await requireClient();
  const checkInId = text(fd, "checkInId", 64);
  const body = text(fd, "body", 4000);
  if (!body) return { error: "Write a message first." };
  const ci = await db.checkIn.findFirst({ where: { id: checkInId, clientId: profile.id } });
  if (!ci) return { error: "Check-in not found." };
  await db.checkInReply.create({ data: { checkInId, authorId: user.id, body } });
  await notifyCoach(profile.coachId, (base) => (to) => emails.clientReplied(to, user.name, `${base}/coach/clients/${profile.id}?checkin=${checkInId}`));
  after(() =>
    sendPush([{ userId: profile.coachId, url: `/coach/clients/${profile.id}?checkin=${checkInId}` }], {
      title: `${user.name} replied`,
      body: "They replied on their check-in.",
      tag: `checkin-${checkInId}`,
    }),
  );
  revalidatePath("/app/check-ins", "layout");
  return { ok: true, message: "Sent." };
}

export async function addMeasurementAction(_: FormState, fd: FormData): Promise<FormState> {
  const { user, profile } = await requireClient();
  try {
    const day = logDay(fd, todayIn(user.timezone));
    const o = { min: 10, max: 300 };
    const data = {
      chestCm: num(fd, "chestCm", "Chest", o),
      waistCm: num(fd, "waistCm", "Waist", o),
      hipsCm: num(fd, "hipsCm", "Hips", o),
      armCm: num(fd, "armCm", "Arm", { min: 5, max: 100 }),
      thighCm: num(fd, "thighCm", "Thigh", { min: 5, max: 150 }),
      neckCm: num(fd, "neckCm", "Neck", { min: 5, max: 100 }),
    };
    if (Object.values(data).every((v) => v === null)) throw new InputError("Enter at least one measurement.");
    await db.measurement.create({ data: { clientId: profile.id, day, ...data, notes: text(fd, "notes", 500) } });
  } catch (e) {
    return fail(e);
  }
  revalidatePath("/app/progress");
  return { ok: true, message: "Measurements saved." };
}

const POSES = ["FRONT", "SIDE", "BACK", "OTHER"] as const;
const MAX_PHOTO = 10 * 1024 * 1024;

export async function uploadPhotoAction(_: FormState, fd: FormData): Promise<FormState> {
  const { user, profile } = await requireClient();
  try {
    const sp = storageProblem();
    if (sp) throw new InputError(sp);
    const day = logDay(fd, todayIn(user.timezone));
    const pose = String(fd.get("pose") ?? "FRONT");
    if (!POSES.includes(pose as (typeof POSES)[number])) throw new InputError("Choose a pose.");
    const files = fd.getAll("photo").filter((f): f is File => f instanceof File && f.size > 0);
    if (files.length === 0) throw new InputError("Choose a photo to upload.");
    if (files.length > 1) throw new InputError("Upload one photo at a time.");
    const file = files[0];
    if (file.size > MAX_PHOTO) throw new InputError("Photos must be under 10 MB.");
    const buf = Buffer.from(await file.arrayBuffer());
    const kind = sniffImage(buf);
    if (!kind) throw new InputError("Upload a JPG, PNG or WebP photo.");
    const key = `clients/${profile.id}/${crypto.randomUUID()}.${kind.ext}`;
    await putObject(key, buf, kind.mime);
    await db.progressPhoto.create({
      data: { clientId: profile.id, day, pose: pose as (typeof POSES)[number], storageKey: key, mimeType: kind.mime },
    });
  } catch (e) {
    return fail(e);
  }
  revalidatePath("/app/progress");
  return { ok: true, message: "Photo uploaded. Only you and your coach can see it." };
}

export async function deletePhotoAction(fd: FormData) {
  const { profile } = await requireClient();
  const id = text(fd, "id", 64);
  const photo = await db.progressPhoto.findFirst({ where: { id, clientId: profile.id } });
  if (!photo) return;
  await db.progressPhoto.delete({ where: { id: photo.id } });
  await deleteObject(photo.storageKey);
  revalidatePath("/app/progress");
}

export async function toggleTaskAction(fd: FormData) {
  const { user, profile } = await requireClient();
  const taskId = text(fd, "taskId", 64);
  const task = await db.task.findFirst({ where: { id: taskId, clientId: profile.id } });
  if (!task) return;
  const today = todayIn(user.timezone);
  const day = task.frequency === "WEEKLY" ? startOfWeek(today) : task.frequency === "DAILY" ? today : "once";
  const existing = await db.taskCompletion.findUnique({ where: { taskId_day: { taskId, day } } });
  if (existing) await db.taskCompletion.delete({ where: { id: existing.id } });
  else await db.taskCompletion.create({ data: { taskId, day } });
  revalidatePath("/app");
}

// ---------- Food diary ----------

function mealFrom(fd: FormData) {
  const meal = String(fd.get("meal") ?? "");
  if (!isMeal(meal)) throw new InputError("Choose a meal.");
  return meal;
}

/** Adds a food to a meal. Nutrition is worked out on the server from the stored food. */
export async function addFoodEntryAction(_: FormState, fd: FormData): Promise<FormState> {
  const { user, profile } = await requireClient();
  try {
    const day = logDay(fd, todayIn(user.timezone));
    const meal = mealFrom(fd);
    const amount = num(fd, "amount", "Amount", { min: 0.1, max: 5000 });
    if (amount === null) throw new InputError("Enter how much you had.");
    const food = await resolveFood(text(fd, "ref", 80), profile.id);
    if (!food) throw new InputError("That food couldn't be found. Search for it again.");
    const n = entryNutrition(food, amount);
    await db.foodEntry.create({
      data: { clientId: profile.id, day, meal, foodId: food.id, name: food.name, brand: food.brand, amount, unit: food.unit, ...n },
    });
    await recomputeDiaryTotals(profile.id, day);
  } catch (e) {
    return fail(e);
  }
  revalidatePath("/app", "layout");
  return { ok: true, message: "Added." };
}

/** Logs calories (and optionally macros) without a food, e.g. a meal out. */
export async function quickAddAction(_: FormState, fd: FormData): Promise<FormState> {
  const { user, profile } = await requireClient();
  try {
    const day = logDay(fd, todayIn(user.timezone));
    const meal = mealFrom(fd);
    const kcal = num(fd, "kcal", "Calories", { min: 0, max: 5000, int: true });
    if (kcal === null) throw new InputError("Enter the calories.");
    const m = (k: string, l: string) => num(fd, k, l, { min: 0, max: 500 }) ?? 0;
    await db.foodEntry.create({
      data: {
        clientId: profile.id,
        day,
        meal,
        name: text(fd, "name", 120) || "Quick add",
        kcal,
        proteinG: m("proteinG", "Protein"),
        carbsG: m("carbsG", "Carbs"),
        fatG: m("fatG", "Fat"),
      },
    });
    await recomputeDiaryTotals(profile.id, day);
  } catch (e) {
    return fail(e);
  }
  revalidatePath("/app", "layout");
  return { ok: true, message: "Added." };
}

const PhotoEntries = z
  .array(
    z.object({
      name: z.string(),
      ref: z.string().nullable(),
      unit: z.enum(["g", "ml"]),
      amount: z.number(),
      per100: z.object({ kcal: z.number(), proteinG: z.number(), carbsG: z.number(), fatG: z.number() }),
    }),
  )
  .min(1)
  .max(PHOTO_MAX_ITEMS);

/**
 * Adds the foods the client checked after taking a photo. Common foods (and any swapped in from search)
 * use their stored values; the rest use the photo estimate (it's the client's own diary, as with a quick add).
 */
export async function addPhotoFoodsAction(_: FormState, fd: FormData): Promise<FormState> {
  const { user, profile } = await requireClient();
  try {
    const day = logDay(fd, todayIn(user.timezone));
    const meal = mealFrom(fd);
    let parsed: z.infer<typeof PhotoEntries>;
    try {
      parsed = PhotoEntries.parse(JSON.parse(String(fd.get("items") ?? "")));
    } catch {
      throw new InputError("Nothing to add. Take the photo again.");
    }
    const rows = [];
    for (const it of parsed) {
      const name = it.name.replace(/\s+/g, " ").trim().slice(0, 120) || "Food from photo";
      if (!Number.isFinite(it.amount) || it.amount < 1 || it.amount > 2000)
        throw new InputError(`Enter an amount from 1 to 2000 ${it.unit} for ${name}.`);
      const amount = Math.round(it.amount * 10) / 10;
      const food = it.ref ? await resolveFood(it.ref.slice(0, 40), profile.id) : null;
      if (food) {
        rows.push({ foodId: food.id, name: food.name, brand: food.brand, amount, unit: food.unit, ...entryNutrition(food, amount) });
        continue;
      }
      const lim = (n: number, max: number) => (Number.isFinite(n) ? Math.min(max, Math.max(0, n)) : 0);
      const per100 = { kcal: lim(it.per100.kcal, 900), proteinG: lim(it.per100.proteinG, 100), carbsG: lim(it.per100.carbsG, 100), fatG: lim(it.per100.fatG, 100) };
      rows.push({ name, amount, unit: it.unit, ...nutritionFor(per100, amount) });
    }
    await db.foodEntry.createMany({ data: rows.map((r) => ({ clientId: profile.id, day, meal, ...r })) });
    await recomputeDiaryTotals(profile.id, day);
  } catch (e) {
    return fail(e);
  }
  revalidatePath("/app", "layout");
  return { ok: true, message: "Added." };
}

/** Saves a food from a label so the client can log it again later. */
export async function createCustomFoodAction(_: FormState, fd: FormData): Promise<FormState> {
  const { profile } = await requireClient();
  try {
    const name = text(fd, "name", 120);
    if (!name) throw new InputError("Give the food a name.");
    const barcode = text(fd, "barcode", 20).replace(/\s/g, "");
    if (barcode && !isBarcode(barcode)) throw new InputError("A barcode is 8 to 14 digits.");
    const per = (k: string, l: string, max: number) => {
      const v = num(fd, k, l, { min: 0, max });
      if (v === null) throw new InputError(`Enter ${l.toLowerCase()} per 100.`);
      return v;
    };
    const servingG = num(fd, "servingG", "Serving size", { min: 1, max: 2000 });
    const food = await db.food.create({
      data: {
        source: "CUSTOM",
        ownerClientId: profile.id,
        name,
        brand: text(fd, "brand", 80),
        barcode: barcode || null,
        unit: fd.get("unit") === "ml" ? "ml" : "g",
        kcal: per("kcal", "Calories", 950),
        proteinG: per("proteinG", "Protein", 100),
        carbsG: per("carbsG", "Carbs", 100),
        fatG: per("fatG", "Fat", 100),
        servingG,
        servingLabel: servingG ? text(fd, "servingLabel", 40) || "1 serving" : "",
      },
    });
    return { ok: true, message: "Food saved.", ref: `d:${food.id}` };
  } catch (e) {
    return fail(e);
  }
}

export async function deleteFoodEntryAction(fd: FormData) {
  const { profile } = await requireClient();
  const entry = await db.foodEntry.findFirst({ where: { id: text(fd, "id", 64), clientId: profile.id } });
  if (!entry) return;
  await db.foodEntry.delete({ where: { id: entry.id } });
  await recomputeDiaryTotals(profile.id, entry.day);
  revalidatePath("/app", "layout");
}
