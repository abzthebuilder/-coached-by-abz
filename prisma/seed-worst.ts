// Worst-case test data ("break the UI"): realistic but awkward names, emails, numbers, long text,
// empty and exactly-one states, and long lists. Used to check every screen still looks right.
// Local testing only: refuses to run in production or against a Railway database.
//
//   STORAGE_DIR=/tmp/vol npm run db:seed:worst
//
// Log in as WORST.coach to see the coach side, or any client in WORST.clients.
import "dotenv/config";
import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import sharp from "sharp";
import fs from "node:fs/promises";
import path from "node:path";
import { createPrismaClient } from "../src/lib/prisma";

const url = process.env.DATABASE_URL ?? "";
if (process.env.NODE_ENV === "production" || /railway|rlwy/i.test(url)) {
  console.error("Refusing to load worst-case test data into a production database.");
  process.exit(1);
}

if (process.env.STORAGE_DRIVER === "s3") {
  console.error("Worst-case test data only writes photos to local storage.");
  process.exit(1);
}

const db = createPrismaClient();

// Same folder rules as src/lib/storage.ts (local driver), which can't be imported outside the server.
const storageDir = path.resolve(
  process.env.STORAGE_DIR || (process.env.RAILWAY_VOLUME_MOUNT_PATH ? path.join(process.env.RAILWAY_VOLUME_MOUNT_PATH, "photos") : "./storage"),
);
async function putObject(key: string, body: Buffer) {
  const p = path.join(storageDir, key);
  await fs.mkdir(path.dirname(p), { recursive: true });
  await fs.writeFile(p, body);
}
const TZ = "Europe/London";
const today = new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date());
const add = (d: string, n: number) => {
  const x = new Date(d + "T00:00:00Z");
  x.setUTCDate(x.getUTCDate() + n);
  return x.toISOString().slice(0, 10);
};
const ago = (days: number) => new Date(Date.now() - days * 86400000);
let seed = 11;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

export const WORST = {
  coach: { email: "coach@worst.test", password: "worst-coach-pass-1", name: "Konstantin Oberhauser-Wettstein" },
  password: "worst-client-pass-1",
  clients: {
    aleksandra: { name: "Aleksandra Wiśniewska-Kowalczyk", email: "aleksandra.wisniewska-kowalczyk@northwind-industries-holdings.example.com" },
    jo: { name: "Jo", email: "jo@b.co" },
    christopher: { name: "Christopher Alexander Montgomery III", email: "first.last+coaching-notifications@example.com" },
    dang: { name: "Đặng Thị Ngọc Hân", email: "ngochan.dang@example.com" },
    wang: { name: "王秀英", email: "wang.xiuying@example.com" },
    noor: { name: "نور الهدى عبد الرحمن", email: "noor.abdulrahman@example.com" },
    sean: { name: "Seán O'Brien-Ó Súilleabháin", email: "sean.obrien@example.com" },
    fox: { name: "🦊 Fox", email: "fox@example.com" },
    chris1: { name: "Chris Evans", email: "chris.evans@example.com" },
    chris2: { name: "Chris Evans", email: "c.evans.training@example.com" },
  },
};

// ---------- realistic long text ----------
const LONG_ABOUT = [
  "Hi ABZ, I've been following you on Instagram for about a year and finally decided to stop putting this off. I'm 34, I work long shifts as a nurse (three 12-hour days a week, sometimes nights) and I've got two kids under seven, so my routine is honestly all over the place.",
  "I used to play netball at county level until my early twenties, then uni, work and kids happened and I stopped doing anything consistent. I've tried a lot of things since: a couple of online programmes, two different PTs, the gym on and off, couch to 5k (got to week 6, twice). I always start strong and then a bad week at work or one of the kids getting ill knocks me off and I never get back on track.",
  "What I want: to lose around 15kg, mainly round my stomach, and actually feel strong again. I'd love to be able to do a proper push-up and deadlift my own bodyweight. I also want to stop the cycle of being 'good' Monday to Thursday and then eating everything at the weekend.",
  "Food-wise I skip breakfast most days, live on coffee and whatever's in the staff room, then eat a big dinner late with the kids' leftovers. I don't really drink alcohol any more. I've done calorie counting before and found it really stressful, so I'd want something more flexible if possible.",
  "I can realistically train 3 times a week, 45 minutes max, at the PureGym near work. I'm a bit nervous about the free-weights area because I've never really been shown how to use the barbells properly. Happy to send photos and do check-ins, I just need someone to keep me accountable and tell me exactly what to do. Thanks for reading all this!",
].join("\n\n");

const LONG_INJURIES =
  "Lower back flares up after long shifts (no diagnosis, physio said it's muscular). Left knee clicks on stairs since a netball injury in 2012, partial ACL tear, no surgery. Mild asthma, I carry an inhaler but rarely need it.";

const LONG_CHECKIN = {
  trainingNotes:
    "Got all three sessions in this week, but Thursday's was rushed because I got held back at work so I only did the first two exercises properly. Squats felt really good on Monday, I added 2.5kg and still got all my reps with decent depth (I filmed the last set, will send it). The Romanian deadlifts still feel weird in my lower back rather than my hamstrings, not painful exactly, just a pulling feeling. Is that normal or am I doing something wrong? Also the leg press at my gym was taken both times so I swapped it for goblet squats with the 24kg kettlebell, hope that's okay.",
  nutritionNotes:
    "Better than last week. Hit protein 5 out of 7 days, mostly by having the yoghurt and whey thing you suggested for breakfast. Saturday was a disaster though, my sister's birthday, we went for a curry and then drinks, and I didn't log any of it because I didn't want to see the number. Sunday I was starving all day for some reason. Water has been good, around 2.5L most days.",
  wins: "Did my first ever full push-up on Wednesday!! Also my work trousers are loose for the first time in ages and a colleague asked if I'd lost weight. Slept better too since I stopped scrolling in bed.",
  struggles:
    "Night shifts. Three nights in a row this week completely wrecked my eating, I end up grazing on biscuits at 3am because everyone brings them in. Also struggling to get my steps in on days off because I'm just exhausted and the kids want me to sit with them.",
  questions:
    "1) Should I still try to hit my steps on night shift weeks or is it okay to lower the goal? 2) Can I swap the Tuesday session to Wednesday when I'm on lates? 3) Is creatine worth taking, my friend swears by it? 4) What should I eat before a night shift so I'm not starving at 3am?",
};

const LONG_REPLY = [
  "Brilliant week overall, and that first full push-up is a huge milestone. Well done!",
  "On the RDLs: a pulling feeling in the lower back usually means the hips aren't going back far enough and you're bending from the waist instead. Next session, film from the side, think 'close the car door with your bum', keep the bar touching your legs the whole way down, and stop when you feel a stretch in your hamstrings, even if that's only just below the knee. Drop the weight by 10kg for two weeks while we fix it.",
  "Night shifts: yes, lower the step goal to 6,000 on those weeks, consistency matters more than the exact number. For 3am, have a planned snack ready (Greek yoghurt + fruit, or a wrap with chicken) so you're not relying on the biscuit tin.",
  "Swapping Tuesday to Wednesday is completely fine, just keep at least one rest day between the two lower-body sessions.",
  "Creatine: it's one of the few supplements with solid evidence. 3-5g a day, any time, every day. Not essential, but fine to add if you want.",
  "Keep logging the weekends, even the messy ones. One curry won't undo a week, but not knowing what happened makes it harder to plan. Proud of you this week.",
].join("\n\n");

const LONG_EXERCISES = [
  { name: "Single-arm dumbbell Romanian deadlift (paused at knee)", sets: 3, reps: "8-10 each side" },
  { name: "Seated cable row, close neutral grip, 2 s squeeze", sets: 4, reps: "10-12" },
  { name: "Smith machine incline press (30°)", sets: 3, reps: "6-8" },
  { name: "Barbell back squat", sets: 6, reps: "3" },
  { name: "Bulgarian split squat with front-foot elevated", sets: 3, reps: "10 each leg" },
  { name: "Lat pulldown", sets: 1, reps: "AMRAP" },
  { name: "Cable lateral raise", sets: 3, reps: "12-15 + 1 drop set" },
  { name: "Hip thrust", sets: 3, reps: "8" },
  { name: "Face pull", sets: 2, reps: "15-20" },
  { name: "EZ-bar curl to triceps rope pushdown superset", sets: 3, reps: "12/12" },
  { name: "Dead bug", sets: 2, reps: "8 each side" },
  { name: "Incline treadmill walk (12% incline, 5 km/h)", sets: 1, reps: "20 min" },
];

const FOODS = [
  { name: "Tesco Finest Belgian Milk Chocolate & Hazelnut Praline Selection Box", brand: "Tesco Finest", amount: 45, kcal: 254, p: 3.2, c: 24.1, f: 15.8 },
  { name: "Müller Corner Strawberry Yogurt", brand: "Müller", amount: 124, kcal: 133, p: 4.8, c: 19.3, f: 3.8 },
  { name: "Chicken breast, skinless, grilled", brand: "", amount: 250, kcal: 400, p: 80, c: 0, f: 9 },
  { name: "Quick add", brand: "", amount: null, kcal: 1250, p: 45, c: 140, f: 52 },
  { name: "Grenade Carb Killa High Protein Bar White Chocolate Cookie", brand: "Grenade", amount: 60, kcal: 214, p: 20, c: 17, f: 8.4 },
  { name: "Oats", brand: "Quaker Oat So Simple Original Big Bowl Porridge Sachets Multipack", amount: 57, kcal: 213, p: 6.4, c: 34, f: 4.6 },
  { name: "Banana", brand: "", amount: 118, kcal: 105, p: 1.3, c: 27, f: 0.4 },
  { name: "Semi-skimmed milk", brand: "Cravendale", amount: 33.3, kcal: 16.3, p: 1.2, c: 1.6, f: 0.6 },
];

const FIRST = ["Amelia", "Oliver", "Isla", "George", "Ava", "Noah", "Freya", "Arthur", "Mia", "Leo", "Priya", "Mohammed", "Zara", "Kwame", "Siobhan", "Callum", "Aisha", "Tomasz", "Chloe", "Rhys"];
const LAST = ["Smith", "Jones", "Taylor", "Brown", "Williams", "Patel", "Khan", "Murphy", "Nowak", "Okafor"];

async function image(w: number, h: number, hue: number) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
    <rect width="100%" height="100%" fill="hsl(${hue},35%,30%)"/>
    <circle cx="${w / 2}" cy="${h / 2}" r="${Math.min(w, h) * 0.4}" fill="none" stroke="#d4af37" stroke-width="${Math.max(2, Math.min(w, h) * 0.04)}"/>
  </svg>`;
  return sharp(Buffer.from(svg)).png().toBuffer();
}

async function makeClient(coachId: string, who: { name: string; email: string }, extra: Record<string, unknown> = {}) {
  const user = await db.user.create({
    data: {
      email: who.email,
      name: who.name,
      role: "CLIENT",
      timezone: TZ,
      passwordHash: await bcrypt.hash(WORST.password, 4),
      clientProfile: { create: { coachId, startDay: add(today, -60), healthConsentAt: new Date(), termsAcceptedAt: new Date(), ...extra } },
    },
    include: { clientProfile: true },
  });
  return { user, cp: user.clientProfile! };
}

async function main() {
  // Clear any previous worst-case data.
  const old = await db.user.findUnique({ where: { email: WORST.coach.email } });
  if (old) {
    const clients = await db.clientProfile.findMany({ where: { coachId: old.id }, select: { userId: true } });
    await db.user.deleteMany({ where: { id: { in: clients.map((c) => c.userId) } } });
    await db.user.delete({ where: { id: old.id } });
  }

  const coach = await db.user.create({
    data: { email: WORST.coach.email, name: WORST.coach.name, role: "COACH", timezone: TZ, passwordHash: await bcrypt.hash(WORST.coach.password, 4) },
  });
  await db.communityMember.create({ data: { userId: coach.id, coachId: coach.id, displayName: WORST.coach.name.slice(0, 30) } });

  // ---------- templates ----------
  const big = await db.workoutTemplate.create({
    data: {
      coachId: coach.id,
      name: "Upper Body Hypertrophy, Push Focus (Weeks 1-4, deload in week 5)",
      notes: "Warm up for 10 minutes: 5 min bike, then band pull-aparts and two light ramp-up sets of the first exercise. Rest 2-3 minutes on the big lifts and 60-90 seconds on everything else. Leave 1-2 reps in the tank on every set except the last set of each exercise.",
      exercises: {
        create: LONG_EXERCISES.map((e, i) => ({ ...e, order: i, notes: i === 0 ? "Keep the dumbbell close to your leg, hinge from the hips, pause for a full second just below the knee, then drive the hips forward. If you feel it in your lower back rather than your hamstrings, lower the weight and slow the descent to three seconds." : "" })),
      },
    },
  });
  await db.workoutTemplate.create({ data: { coachId: coach.id, name: "New workout" } });
  for (const n of ["Upper A", "Upper A"]) await db.workoutTemplate.create({ data: { coachId: coach.id, name: n, exercises: { create: [{ order: 0, name: "Bench Press", sets: 3, reps: "6-8" }] } } });

  const C = WORST.clients;

  // ---------- Aleksandra: a year of heavy, extreme data ----------
  {
    const { user, cp } = await makeClient(coach.id, C.aleksandra, {
      startDay: add(today, -365),
      goal: "FAT_LOSS",
      nutritionNotes: LONG_ABOUT,
      // Every body stat at the edge of what the form accepts.
      sex: "FEMALE",
      birthYear: Number(today.slice(0, 4)) - 100,
      heightCm: 229.9,
      bodyFatPct: 60,
      activityLevel: "EXTRA_ACTIVE",
      coachNotes: "Works three 12-hour shifts a week, nights every third week. Two kids. Previous ACL tear (left), lower back flares after shifts. Responds well to clear instructions and short voice notes. Wants to deadlift bodyweight by summer.\n\nAdjust step goal on night weeks. Check RDL form video next check-in.",
    });
    await db.nutritionTarget.create({ data: { clientId: cp.id, calories: 4850, proteinG: 320, carbsG: 600, fatG: 140, stepGoal: 25000, effectiveDay: add(today, -365) } });
    // Nine blocks with long names, the last one a year long; one workout every day plus a long optional one.
    const plan = await db.trainingPlan.create({ data: { clientId: cp.id, name: big.name, startDay: add(today, -365), workoutsPerWeek: 6, notes: "Add 2.5kg when you hit the top of the rep range on every set. If you miss a session, carry on with the next one rather than doubling up. Deload in week 5: same exercises, half the sets, same weights." } });
    const blocks = [];
    for (const [i, weeks] of [4, 1, 4, 1, 4, 1, 4, 1, 52].entries()) {
      blocks.push(await db.planBlock.create({ data: { planId: plan.id, order: i, weeks, name: weeks === 1 ? "Deload" : `Hypertrophy accumulation phase ${i + 1} with extra volume`.slice(0, 60) } }));
    }
    const last = blocks[blocks.length - 1];
    const pw = await db.planWorkout.create({
      data: { planId: plan.id, blockId: last.id, order: 0, days: [1, 2, 3, 4, 5, 6, 7], name: big.name, focus: "Chest, front and side delts, triceps, upper back, rear delts, forearms and core", notes: "Push day", exercises: { create: LONG_EXERCISES.map((e, i) => ({ ...e, order: i })) } },
      include: { exercises: true },
    });
    await db.planWorkout.create({ data: { planId: plan.id, blockId: last.id, order: 1, days: [], name: "Optional conditioning finisher: sled pushes, bike sprints and carries", exercises: { create: [{ order: 0, name: "Sled Push", sets: 10, reps: "20 metres there and back" }] } } });
    let w = 150.5;
    for (let i = 365; i >= 0; i--) {
      const day = add(today, -i);
      w -= 0.06 + (rnd() - 0.5) * 0.3;
      if (rnd() < 0.15) continue; // gaps
      await db.dailyLog.create({
        data: { clientId: cp.id, day, weightKg: Math.round(w * 10) / 10, calories: Math.round(4300 + rnd() * 550), proteinG: Math.round(280 + rnd() * 60), carbsG: 560, fatG: 130, steps: i === 0 ? 31250 : Math.round(18000 + rnd() * 13000) },
      });
      if (i % 3 === 0 && i > 0) {
        await db.workoutLog.create({
          data: {
            clientId: cp.id,
            planWorkoutId: pw.id,
            name: pw.name,
            day,
            notes: i === 3 ? "Gym was rammed, had to swap the Smith machine press for dumbbells. Felt strong though, PB on squat." : "",
            sets: { create: pw.exercises.flatMap((e) => Array.from({ length: e.sets }, (_, n) => ({ exerciseName: e.name, exerciseKey: e.name.toLowerCase(), setNumber: n + 1, weightKg: e.name === "Barbell back squat" ? 227.5 : 32.5, reps: e.name === "Barbell back squat" ? 1 : 12 }))) },
          },
        });
      }
    }
    for (let k = 52; k >= 1; k--) {
      const long = k === 1;
      const ci = await db.checkIn.create({
        data: {
          clientId: cp.id,
          type: "WEEKLY",
          day: add(today, -7 * k),
          bodyWeightKg: Math.round((150.5 - (52 - k) * 0.4) * 10) / 10,
          sleepHours: 5.5,
          sleepQuality: 2,
          energy: 3,
          trainingRating: 4,
          nutritionRating: 2,
          ...(long ? LONG_CHECKIN : k % 2 ? {} : { wins: "Hit all sessions." }),
          createdAt: ago(7 * k),
        },
      });
      if (k > 1) await db.checkInReply.create({ data: { checkInId: ci.id, authorId: coach.id, body: k === 2 ? LONG_REPLY : "Good week, keep going." } });
    }
    await db.measurement.create({ data: { clientId: cp.id, day: add(today, -300), chestCm: 128.5, waistCm: 121.3, hipsCm: 134, armCm: 41.25, thighCm: 78, neckCm: 44, notes: "Measured first thing in the morning before breakfast, tape just above the belly button." } });
    await db.measurement.create({ data: { clientId: cp.id, day: add(today, -2), waistCm: 98.7 } });
    const poses = ["FRONT", "SIDE", "BACK"] as const;
    for (let k = 0; k < 30; k++) {
      const [wd, ht] = k === 0 ? [4000, 200] : k === 1 ? [200, 4000] : [600, 800];
      const key = `clients/${cp.id}/${crypto.randomUUID()}.png`;
      await putObject(key, await image(wd, ht, k * 12));
      await db.progressPhoto.create({ data: { clientId: cp.id, day: add(today, -k * 12), pose: poses[k % 3], storageKey: key, mimeType: "image/png" } });
    }
    const titles = [
      "Walk 10,000 steps before 8pm on your days off and log them in the app so we can see the trend across the whole week",
      "Drink 3L of water",
      "Film your last set of Romanian deadlifts from the side",
      "Book the physio appointment for your knee",
      "Prep tomorrow's lunch",
      "No phone in bed",
      "Take progress photos (front, side, back) in the same light",
      "Weigh in",
      "Stretch",
      "Log every meal, even the messy ones",
      "Plan the weekend meals on Friday",
      "Read the article on protein I sent",
    ];
    for (const [i, title] of titles.entries())
      await db.task.create({ data: { clientId: cp.id, title, notes: i === 0 ? "If you're on nights this week, do 6,000 instead." : "", frequency: i % 3 === 0 ? "ONCE" : i % 3 === 1 ? "DAILY" : "WEEKLY", dueDay: i % 3 === 0 ? add(today, i === 0 ? -20 : i) : null } });
    for (const [i, f] of [...FOODS, ...FOODS].entries())
      await db.foodEntry.create({ data: { clientId: cp.id, day: today, meal: i < 3 ? "BREAKFAST" : "SNACKS", name: f.name, brand: f.brand, amount: f.amount, unit: "g", kcal: f.kcal, proteinG: f.p, carbsG: f.c, fatG: f.f } });
    await db.communityMember.create({ data: { userId: user.id, coachId: coach.id, displayName: "Aleksandra Wiśniewska-Kowalcz", notify: "all" } });
    await db.lead.create({
      data: { coachId: coach.id, clientId: cp.id, status: "ACCEPTED", name: C.aleksandra.name, email: C.aleksandra.email, instagram: "aleksandra.wisniewska.fit", goal: "fat", experience: "returning", daysPerWeek: 3, trainsAt: "gym", about: LONG_ABOUT, injuries: LONG_INJURIES, health: {}, heardFrom: "Instagram", program: "transformation", budget: "1000-2500", sex: "FEMALE", birthYear: Number(today.slice(0, 4)) - 100, heightCm: 229.9, consentAt: ago(370), invitedAt: ago(366), createdAt: ago(370) },
    });
  }

  // ---------- Jo: brand new, nothing at all ----------
  await makeClient(coach.id, C.jo, { startDay: today });

  // ---------- Christopher: exactly one of everything ----------
  {
    const { cp } = await makeClient(coach.id, C.christopher, { startDay: add(today, -8), goal: "STRENGTH", checkInFrequency: "MONTHLY", checkInMonthDay: 28 });
    await db.nutritionTarget.create({ data: { clientId: cp.id, calories: 1, proteinG: 1, carbsG: 1, fatG: 1, stepGoal: 1, effectiveDay: add(today, -8) } });
    // A one-week plan that has already finished.
    const plan = await db.trainingPlan.create({ data: { clientId: cp.id, name: "Full body", startDay: add(today, -8), workoutsPerWeek: 1, blocks: { create: { order: 0, weeks: 1 } } }, include: { blocks: true } });
    const pw = await db.planWorkout.create({ data: { planId: plan.id, blockId: plan.blocks[0].id, order: 0, days: [3], name: "Full body", exercises: { create: [{ order: 0, name: "Deadlift", sets: 1, reps: "1" }] } } });
    await db.dailyLog.create({ data: { clientId: cp.id, day: add(today, -1), weightKg: 80, steps: 1, calories: 1 } });
    await db.workoutLog.create({ data: { clientId: cp.id, planWorkoutId: pw.id, name: "Full body", day: add(today, -1), sets: { create: [{ exerciseName: "Deadlift", exerciseKey: "deadlift", setNumber: 1, weightKg: 1, reps: 1 }] } } });
    await db.checkIn.create({ data: { clientId: cp.id, type: "MONTHLY", day: add(today, -1), sleepQuality: 1, energy: 1, trainingRating: 1, nutritionRating: 1 } });
    await db.measurement.create({ data: { clientId: cp.id, day: add(today, -1), waistCm: 1 } });
    await db.task.create({ data: { clientId: cp.id, title: "Rest", frequency: "ONCE", dueDay: today } });
    await db.foodEntry.create({ data: { clientId: cp.id, day: today, meal: "LUNCH", name: "Apple", amount: 1, unit: "g", kcal: 1, proteinG: 0, carbsG: 0.1, fatG: 0 } });
    const key = `clients/${cp.id}/${crypto.randomUUID()}.png`;
    await putObject(key, await image(600, 800, 200));
    await db.progressPhoto.create({ data: { clientId: cp.id, day: add(today, -1), pose: "FRONT", storageKey: key, mimeType: "image/png" } });
  }

  // ---------- partial data, other scripts, paused, emoji, duplicate names ----------
  {
    const { cp } = await makeClient(coach.id, C.dang, { startDay: add(today, -330) });
    await db.nutritionTarget.create({ data: { clientId: cp.id, calories: 1650, proteinG: 120, carbsG: 170, fatG: 55, stepGoal: 8000, effectiveDay: add(today, -330) } });
    for (let i = 30; i >= 0; i -= 2) await db.dailyLog.create({ data: { clientId: cp.id, day: add(today, -i), steps: Math.round(4000 + rnd() * 9000) } });
    await db.checkIn.create({ data: { clientId: cp.id, type: "WEEKLY", day: add(today, -320), sleepQuality: 3, energy: 3, trainingRating: 3, nutritionRating: 3, createdAt: ago(320) } });
  }
  for (const k of ["wang", "noor", "fox", "chris1", "chris2"] as const) {
    const { user, cp } = await makeClient(coach.id, C[k]);
    await db.nutritionTarget.create({ data: { clientId: cp.id, calories: 2200, proteinG: 150, carbsG: 240, fatG: 70, stepGoal: 9000, effectiveDay: add(today, -60) } });
    await db.dailyLog.create({ data: { clientId: cp.id, day: add(today, -1), weightKg: 70.2, steps: 9100 } });
    if (k === "wang" || k === "noor" || k === "fox") await db.communityMember.create({ data: { userId: user.id, coachId: coach.id, displayName: k === "fox" ? "🦊 Fox" : C[k].name } });
  }
  await makeClient(coach.id, C.sean, { active: false });

  // ---------- a long roster ----------
  let n = 0;
  for (const f of FIRST)
    for (const l of LAST.slice(0, 5)) {
      n++;
      const { cp } = await makeClient(coach.id, { name: `${f} ${l}`, email: `${f}.${l}.${n}@example.com`.toLowerCase() }, { startDay: add(today, -Math.round(rnd() * 200)), checkInWeekday: n % 7 });
      if (n % 3 === 0) await db.checkIn.create({ data: { clientId: cp.id, type: "WEEKLY", day: add(today, -(n % 6)), sleepQuality: 4, energy: 4, trainingRating: 4, nutritionRating: 4 } });
    }

  // ---------- invites ----------
  await db.authToken.create({ data: { tokenHash: crypto.randomBytes(16).toString("hex"), kind: "INVITE", email: "bartholomew.fitzgerald@northwind-industries-holdings.example.com", name: "Bartholomew Fitzgerald-Hargreaves", coachId: coach.id, expiresAt: ago(-6) } });
  await db.authToken.create({ data: { tokenHash: crypto.randomBytes(16).toString("hex"), kind: "INVITE", email: "a@b.co", name: "A", coachId: coach.id, expiresAt: ago(-1) } });

  // ---------- leads ----------
  const lead = (data: Record<string, unknown>) =>
    db.lead.create({ data: { coachId: coach.id, goal: "muscle", experience: "beginner", trainsAt: "gym", about: "Want to get in shape.", health: {}, consentAt: new Date(), ...data } as never });
  await lead({ name: "Bartholomew Fitzgerald-Hargreaves", email: "bartholomew.fitzgerald@northwind-industries-holdings.example.com", instagram: "bartholomew.fitzgerald.lifts", goal: "fat", experience: "returning", daysPerWeek: 3, about: LONG_ABOUT, injuries: LONG_INJURIES, heardFrom: "A friend", program: "elite", budget: "0-500", sex: "MALE", birthYear: Number(today.slice(0, 4)) - 18, heightCm: 120 });
  await lead({ name: "Jo", email: "jo.k@b.co", about: "Help", program: "unsure", budget: "500-1000" });
  await lead({ name: "王秀英", email: "xiuying@example.com", program: "foundation", budget: "1000-2500", daysPerWeek: 7 });
  await lead({ name: "Older application", email: "older@example.com", program: "", budget: "", createdAt: ago(330), status: "CONTACTED", phone: "+44 7700 900123" });
  await lead({ name: "Declined Person", email: "declined@example.com", program: "transformation", budget: "0-500", status: "DECLINED" });
  for (let i = 0; i < 55; i++) await lead({ name: `${FIRST[i % 20]} ${LAST[(i * 3) % 10]}`, email: `lead${i}@example.com`, program: ["foundation", "transformation", "elite", "unsure"][i % 4], budget: ["0-500", "500-1000", "1000-2500"][i % 3], createdAt: ago(i), status: i % 5 === 0 ? "CONTACTED" : "NEW" });

  // ---------- community ----------
  const members = await db.communityMember.findMany({ where: { coachId: coach.id } });
  const by = (name: string) => members.find((m) => m.displayName.startsWith(name))!.userId;
  const msg = (authorId: string, body: string, minsAgo: number, extra: Record<string, unknown> = {}) =>
    db.communityMessage.create({ data: { coachId: coach.id, authorId, body, createdAt: new Date(Date.now() - minsAgo * 60000), ...extra } });
  await msg(coach.id, "Welcome to the community, everyone! 👋\n\nA few house rules:\n1. Be kind.\n2. Share your wins, big or small.\n3. Questions about your own plan go in your check-in, not here.\n\nLet's have a great year.", 6000, { pinnedAt: new Date() });
  await msg(by("Aleksandra"), "Found this really useful: https://www.nhs.uk/live-well/exercise/exercise-guidelines/physical-activity-guidelines-for-adults-aged-19-to-64/?utm_source=whatsapp&utm_medium=share", 300);
  await msg(by("王秀英"), "💪💪💪🔥🔥🔥", 250);
  await msg(by("🦊"), "Absolutelyeverythingachesafterlegdaytodayhonestlyicantwalkdownthestairs", 200);
  const m = await msg(by("Aleksandra"), LONG_CHECKIN.trainingNotes + "\n\n" + LONG_CHECKIN.wins, 120);
  for (const mm of members) for (const e of ["💪", "🔥", "👏", "❤️", "👍"]) await db.communityReaction.create({ data: { messageId: m.id, userId: mm.userId, emoji: e } });
  await db.communityReport.create({ data: { messageId: m.id, reporterId: by("🦊") } });
  for (const [w, h, mins] of [[1600, 80, 60], [90, 1600, 30]] as const) {
    const key = `community/${coach.id}/${crypto.randomUUID()}.jpg`;
    await putObject(key, await sharp(await image(w, h, 40)).jpeg().toBuffer());
    await msg(by("نور"), "", mins, { imageKey: key, imageW: w, imageH: h });
  }
  await msg(by("نور"), "شكراً! Thanks everyone 🙏", 5);

  // ---------- private messages ----------
  {
    const aleks = await db.clientProfile.findFirstOrThrow({ where: { user: { email: C.aleksandra.email } }, include: { user: true } });
    const lines = [
      "Morning! Quick question about Thursday.",
      "Sure, what's up?",
      "Can I swap the RDLs for something else? My lower back flared up after last night's shift 😩",
      "Yes, do hip thrusts instead, same sets and reps. Keep it light today.",
      "Absolutelyeverythingachesafterlegdaytodayhonestlyicantwalkdownthestairsorupthemeither",
      "شكراً جزيلاً 🙏",
      "💪🔥💪🔥💪🔥💪🔥💪🔥💪🔥💪🔥💪🔥💪🔥💪🔥",
    ];
    const start = Date.now() - 70 * 3600_000;
    for (let i = 0; i < 64; i++) {
      const fromCoach = i % 2 === 1;
      await db.directMessage.create({
        data: { clientId: aleks.id, authorId: fromCoach ? coach.id : aleks.userId, body: lines[i % lines.length], createdAt: new Date(start + i * 3600_000), readAt: new Date(start + i * 3600_000 + 60_000) },
      });
    }
    // The longest message the box allows, and a voice note whose file won't play.
    await db.directMessage.create({ data: { clientId: aleks.id, authorId: coach.id, body: (LONG_ABOUT + " ").repeat(20).slice(0, 4000), createdAt: new Date(Date.now() - 50 * 60000), readAt: new Date() } });
    const key = `audio/${aleks.id}/${crypto.randomUUID().replace(/-/g, "")}.m4a`;
    await putObject(key, Buffer.concat([Buffer.from([0, 0, 0, 0x18]), Buffer.from("ftypM4A broken-file")]));
    for (const [mins, extra] of [[20, { body: "", audioKey: key, audioSeconds: 180 }], [10, { body: "Also, is it OK to train fasted on night shifts? I'm never hungry at 3am." }], [2, { body: "And one more thing!!" }]] as const)
      await db.directMessage.create({ data: { clientId: aleks.id, authorId: aleks.userId, createdAt: new Date(Date.now() - mins * 60000), ...extra } });
  }

  // Website visitors: a viral spike, quiet days with nothing, every page and every source (some with huge numbers).
  {
    const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London" }).format(new Date());
    const day = (n: number) => new Date(Date.parse(today + "T12:00:00Z") - n * 86400000).toISOString().slice(0, 10);
    const pages = ["/", "/coaching", "/about", "/get-started", "/apply", "/privacy", "/terms"];
    const sources = ["@instagram", "@tiktok", "@facebook", "@youtube", "@google", "@bing", "@duckduckgo", "@x", "@whatsapp", "@linktree", "@email", "@other", "@direct"];
    const rows: { day: string; path: string; views: number }[] = [];
    for (let n = 0; n < 35; n++) {
      if (n % 9 === 4) continue; // days with no visitors at all
      const spike = n === 6 ? 180 : 1; // one post went viral
      pages.forEach((path, i) => rows.push({ day: day(n), path, views: Math.round(((n * 37 + i * 11) % 90) * spike / (i + 1)) + 1 }));
      sources.forEach((path, i) => rows.push({ day: day(n), path, views: Math.round(((n * 13 + i * 7) % 40) * spike / (i + 1)) + 1 }));
    }
    await db.pageStat.createMany({ data: rows });
  }

  console.log("Loaded worst-case data. Coach:", WORST.coach.email, "/", WORST.coach.password, "· clients use", WORST.password);
}

main().finally(() => db.$disconnect());
