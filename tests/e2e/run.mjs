// End-to-end check of the coach and client journeys on a phone, plus data isolation
// between two client accounts. Needs the demo seed (npm run db:seed) for the coach login and
// "Upper A" template, and a running server started with EMAIL_DEV_LOG=<file> DISABLE_REMINDERS=1
// so emails are written to that file instead of being sent:
//   EMAIL_DEV_LOG=/tmp/emails.jsonl DISABLE_REMINDERS=1 npm start
//   EMAIL_DEV_LOG=/tmp/emails.jsonl BASE_URL=http://localhost:3000 npm run test:e2e
import { createRequire } from "node:module";
import assert from "node:assert/strict";
import path from "node:path";

const require = createRequire(import.meta.url);
let pw;
try { pw = require("playwright"); } catch { pw = require(path.join(process.env.NODE_PATH || "/opt/node22/lib/node_modules", "playwright")); }
const { chromium, devices } = pw;
const { PrismaClient } = require(path.resolve("node_modules/@prisma/client"));
const { PrismaPg } = require(path.resolve("node_modules/@prisma/adapter-pg"));
require(path.resolve("node_modules/dotenv")).config();
const fs = require("node:fs");
const { execFileSync } = require("node:child_process");
const { unzipSync, strFromU8 } = require(path.resolve("node_modules/fflate"));

const EMAIL_LOG = process.env.EMAIL_DEV_LOG;
const PUSH_LOG = process.env.PUSH_DEV_LOG;
if (!PUSH_LOG) throw new Error("Set PUSH_DEV_LOG to the same file the server writes notifications to.");
const readPushes = () => (fs.existsSync(PUSH_LOG) ? fs.readFileSync(PUSH_LOG, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)) : []);
const pushesTo = (userId) => readPushes().filter((m) => m.userId === userId);
if (!EMAIL_LOG) throw new Error("Set EMAIL_DEV_LOG to the same file the server writes emails to.");
const mailsTo = (to) =>
  fs.existsSync(EMAIL_LOG) ? fs.readFileSync(EMAIL_LOG, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)).filter((m) => m.to === to) : [];
const linkIn = (mail) => mail.text.match(/https?:\/\/\S+/)[0];
const storageRoot = path.resolve(process.env.STORAGE_DIR || (process.env.RAILWAY_VOLUME_MOUNT_PATH ? path.join(process.env.RAILWAY_VOLUME_MOUNT_PATH, "photos") : "storage"));
const unzip = async (res) => {
  assert.equal(res.status(), 200, "export downloaded");
  assert.equal(res.headers()["content-type"], "application/zip");
  const files = unzipSync(new Uint8Array(await res.body()));
  return { files, json: JSON.parse(strFromU8(files["data.json"])), text: (n) => strFromU8(files[n]) };
};
const COACH_EMAIL = "coach@demo.coachedbyabz.com";
const OFF_STUB = process.env.OFF_STUB_URL || "http://localhost:4010";
try {
  await fetch(`${OFF_STUB}/api/v2/product/5000000000012`);
} catch {
  throw new Error(`Start the food database stub first (node tests/e2e/off-stub.mjs 4010) and run the app with OFF_BASE_URL=${OFF_STUB}`);
}
const nextQ = (page) => page.getByRole("button", { name: "Next", exact: true }).click();
const pickChip = (page, name, value) => page.locator(`label:has(input[name="${name}"][value="${value}"])`).click();
/** The application form, from the main-goal question to the last step. */
async function finishApplication(page, who) {
  await pickChip(page, "goal", "muscle");
  await nextQ(page);
  await page.getByLabel("Tell me about your goals").fill(who.about ?? "Want to get in better shape");
  await nextQ(page);
  await page.getByRole("heading", { name: "A few details about you" }).waitFor();
  if (who.underageFirst) {
    // Under 18: stopped on this screen with a clear reason.
    await page.getByLabel("Age", { exact: true }).fill("16");
    await nextQ(page);
    await page.getByText("Coaching is for people aged 18 and over.").waitFor();
  }
  await page.getByLabel("Age", { exact: true }).fill(String(who.age ?? 30));
  await pickChip(page, "sex", who.sex ?? "MALE");
  if (who.heightCm) {
    await page.getByRole("button", { name: "Use cm" }).click();
    await page.getByLabel("Height in cm").fill(String(who.heightCm));
  } else {
    await page.getByLabel("Feet", { exact: true }).fill(String(who.ft ?? 5));
    await page.getByLabel("Inches", { exact: true }).fill(String(who.inches ?? 10));
  }
  await nextQ(page);
  await pickChip(page, "experience", "returning");
  await pickChip(page, "daysPerWeek", "4");
  await pickChip(page, "trainsAt", "gym");
  await nextQ(page);
  if (who.injuries) await page.getByLabel("Any injuries, or anything else I should know?").fill(who.injuries);
  await nextQ(page);
  if (!who.fromProgrammeCard) {
    await page.getByRole("group", { name: "Which programme are you interested in?" }).waitFor();
    await pickChip(page, "program", who.program ?? "unsure");
    await nextQ(page);
  }
  await page.getByRole("group", { name: "How much are you willing to invest in your coaching, in total?" }).waitFor();
  await pickChip(page, "budget", who.budget ?? "500-1000");
  await nextQ(page);
  await page.getByRole("heading", { name: "Last step" }).waitFor();
  await page.locator('input[name="terms"]').check();
  await page.locator('input[name="consent"]').check();
}
async function fillApplication(page, who) {
  await page.getByLabel("What's your name?").fill(who.name);
  await page.getByLabel("What's your email?").fill(who.email);
  if (who.instagram) await page.getByLabel("What's your Instagram?").fill(who.instagram);
  await nextQ(page);
  await finishApplication(page, who);
}
let leadId;
const until = async (fn, ms = 15000) => {
  const t = Date.now();
  while (Date.now() - t < ms) {
    if (await fn()) return;
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error("timed out waiting");
};
async function joinCommunity(page, name) {
  await page.goto("/app/community");
  await page.getByLabel("Name other members will see").fill(name);
  await page.locator('input[name="agree"]').check();
  await page.getByRole("button", { name: "Join the community" }).click();
  await page.getByLabel("Message", { exact: true }).waitFor();
}
async function sendChat(page, text) {
  await page.getByLabel("Message", { exact: true }).fill(text);
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await page.getByText(text).first().waitFor();
}
const todayLondon = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London" }).format(new Date());

const base = process.env.BASE_URL || "http://localhost:3000";
const run = Date.now().toString(36);
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
const results = [];
const step = async (name, fn) => {
  try { await fn(); results.push(["PASS", name]); console.log("✓", name); }
  catch (e) { results.push(["FAIL", name]); console.error("✗", name, "\n  ", e.message.split("\n")[0]); throw e; }
};
// Waits for something to show. Portal pages can show a loading placeholder for a moment first, so a
// one-off isVisible() straight after a page change can look too early.
const shows = (loc, msg = "expected to be visible") =>
  loc.waitFor({ timeout: 10000 }).catch(() => assert.fail(msg));
// 1x1 PNG
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");

const browser = await chromium.launch();
const phone = () => browser.newContext({ ...devices["iPhone 13"], baseURL: base });
async function login(page, email, password) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await page.waitForURL(/\/(app|coach)/);
}

const coachCtx = await phone();
const coach = await coachCtx.newPage();
const clients = { A: { name: `Alpha Test ${run}`, email: `alpha.${run}@test.coachedbyabz.com`, password: "alpha-password-123" }, B: { name: `Bravo Test ${run}`, email: `bravo.${run}@test.coachedbyabz.com`, password: "bravo-password-123" } };

try {
  await step("Public site shows Apply + Client Login, with no pricing or personal training", async () => {
    const p = await coachCtx.newPage();
    await p.goto("/");
    for (const n of ["Apply for Online Coaching", "Client Login"]) await shows(p.getByRole("link", { name: n }).first(), n);
    assert.equal(await p.getByRole("link", { name: "Apply for Online Coaching" }).first().getAttribute("href"), "/apply", "Apply goes to the built-in form");
    for (const u of ["/", "/coaching", "/about", "/get-started", "/privacy", "/apply"]) {
      await p.goto(u);
      const text = await p.locator("body").innerText();
      assert.ok(!/£|€|\$\d|\/mo\b|klarna|pricing|\bprices?\b/i.test(text), `no pricing on ${u}`);
      assert.ok(!/personal training|PT consultation|calendly/i.test(text), `no personal training on ${u}`);
    }
    // Programmes: shown with what's included, no prices; each opens the application with it chosen.
    await p.goto("/coaching");
    for (const name of ["Transformation", "Elite"]) await p.getByRole("heading", { name: `ABZ ${name}`, exact: true }).waitFor();
    assert.equal(await p.getByRole("heading", { name: "ABZ Foundation" }).count(), 0, "3-month programme removed");
    assert.equal(await p.locator('a[href^="/apply?program="]').count(), 2, "two programmes");
    await p.getByText("Most popular", { exact: true }).waitFor();
    await p.getByText("Best results package", { exact: true }).waitFor();
    await p.getByText("1 private 1:1 coaching call every week").waitFor();
    // What you get: weekly only, with 1:1 calls and the app.
    for (const t of ["Weekly 1:1 calls with me", "Weekly check-ins with a personal reply from me"]) await p.getByText(t, { exact: true }).waitFor();
    await p.getByText(/^Access to my premium app/).waitFor();
    assert.ok(!/monthly check-ins|weekly or monthly|every week or month/i.test(await p.locator("main").innerText()), "no monthly check-ins on /coaching");
    assert.equal(await p.getByRole("link", { name: "Apply for Transformation" }).getAttribute("href"), "/apply?program=transformation");
    await p.goto("/");
    await p.getByRole("link", { name: "Choose your programme" }).click();
    await p.getByRole("heading", { name: "Choose your programme" }).waitFor();
    await p.goto("/terms");
    await p.getByRole("heading", { name: "Health disclaimer", exact: true }).waitFor();
    await shows(p.getByRole("link", { name: "Terms" }).first(), "terms link in footer");
    const manifest = await (await p.request.get("/manifest.webmanifest")).json();
    assert.equal(manifest.name, "Coached by ABZ");
    assert.equal(manifest.display, "standalone");
    for (const u of ["/apple-icon", "/icon/192", "/icon/512", "/opengraph-image"]) {
      const r = await p.request.get(u);
      assert.equal(r.status(), 200, u);
      assert.equal(r.headers()["content-type"], "image/png", u);
    }
    await p.goto("/");
    assert.ok(await p.locator('meta[property="og:image"]').count(), "link preview image set");
    await p.goto("/privacy");
    await shows(p.getByRole("link", { name: "ablofe1@gmail.com" }).first(), "privacy contact shown");
    await p.close();
  });

  await step("Coach logs in on a phone", () => login(coach, "coach@demo.coachedbyabz.com", "coach-demo-pass-1"));

  for (const k of ["A", "B"]) {
    await step(`Coach invites client ${k}; client accepts and lands on Today`, async () => {
      await coach.goto("/coach");
      await coach.getByLabel("Client name").fill(clients[k].name);
      await coach.getByLabel("Client email").fill(clients[k].email);
      await coach.getByRole("button", { name: "Create invite link" }).click();
      const link = await coach.getByLabel("Link").inputValue();
      assert.match(link, /\/invite\//);
      await coach.getByText(`Invite emailed to ${clients[k].email}`).waitFor();
      const invite = mailsTo(clients[k].email).at(-1);
      assert.ok(invite && invite.subject.includes("ready to set up") && linkIn(invite) === link, "invite email has the link");
      if (k === "A") {
        // Copy link must put the whole invite link on the clipboard (not leave the website address there),
        // and the link's preview must say it's the invite, so a wrong paste is obvious in WhatsApp.
        await coach.context().grantPermissions(["clipboard-read", "clipboard-write"], { origin: base });
        await coach.getByRole("button", { name: "Copy link" }).click();
        await coach.getByRole("button", { name: "Copied", exact: true }).waitFor();
        assert.equal(await coach.evaluate(() => navigator.clipboard.readText()), link, "Copy link copies the full invite link");
        const html = await (await fetch(link)).text();
        assert.match(html, /property="og:title" content="You(&#x27;|')re invited to Coached by ABZ"/, "invite link previews as an invite");
        assert.match(html, /name="robots" content="noindex, nofollow"/, "invite pages stay out of search engines");
        assert.match(html, /property="og:image"/, "invite preview still has the picture");
      }
      const ctx = await phone();
      const p = await ctx.newPage();
      await p.goto(link.replace(/^https?:\/\/[^/]+/, base));
      await p.getByLabel("Password", { exact: true }).fill(clients[k].password);
      await p.getByLabel("Confirm password").fill(clients[k].password);
      if (k === "A") {
        // The server refuses an account without health data consent, even if the browser check is bypassed.
        await p.locator('input[name="terms"]').check();
        await p.locator('input[name="consent"]').evaluate((el) => el.removeAttribute("required"));
        await p.getByRole("button", { name: "Create my account" }).click();
        await p.getByText("Please tick the box to agree to the privacy policy").waitFor();
      }
      await p.locator('input[name="terms"]').check(); // 18+ and terms
      await p.locator('input[name="consent"]').check(); // health data consent (separate, as UK GDPR expects)
      await p.getByRole("button", { name: "Create my account" }).click();
      await p.waitForURL(/\/app/);
      await p.getByText("You're in.").waitFor(); // a loading placeholder can show for a moment first
      const prof = await db.clientProfile.findFirst({ where: { user: { email: clients[k].email } } });
      assert.ok(prof?.healthConsentAt instanceof Date, "consent date recorded");
      assert.ok(prof?.termsAcceptedAt instanceof Date, "terms acceptance recorded");
      clients[k].ctx = ctx; clients[k].page = p;
      // invite link is single-use
      const p2 = await (await phone()).newPage();
      await p2.goto(link.replace(/^https?:\/\/[^/]+/, base));
      await shows(p2.getByText("Invite expired"), "used invite rejected");
      await p2.context().close();
    });
  }
  const A = clients.A.page, B = clients.B.page;
  const profA = await db.clientProfile.findFirst({ where: { user: { email: clients.A.email } } });
  const profB = await db.clientProfile.findFirst({ where: { user: { email: clients.B.email } } });

  await step("Coach assigns a plan from a template, sets targets via macro calculator, adds a task", async () => {
    await coach.goto(`/coach/clients/${profA.id}?view=plan`);
    await coach.getByLabel("Plan name").fill("Test block");
    await coach.getByLabel("First block", { exact: true }).fill("Accumulation");
    await coach.getByLabel("First block length").selectOption("4");
    await coach.getByRole("button", { name: "Create plan" }).click();
    await coach.getByText("New plan created").waitFor();
    await coach.reload();
    await coach.getByLabel("Template").selectOption({ label: "Upper A" });
    await coach.getByRole("button", { name: "Add", exact: true }).click();
    await coach.waitForURL(/open=/);

    // Build the workout with the pickers: a new exercise from the list, sets and reps from wheels, days 1 and 4.
    const pw0 = await db.planWorkout.findFirst({ where: { plan: { clientId: profA.id } } });
    assert.deepEqual(pw0.days, [1], "a new workout goes on the first free day");
    const editor = coach.locator(`#w-${pw0.id}`);
    await editor.getByLabel("Focus (shown under the name)").fill("Chest, back, shoulders");
    await editor.locator('label:has(input[name=days][value="4"])').click();
    await editor.getByRole("button", { name: "+ Add exercise" }).click();
    const picker = coach.getByRole("dialog", { name: "Choose exercise" });
    await picker.getByLabel("Search exercises").fill("rdl");
    await picker.getByRole("button", { name: "Romanian Deadlift", exact: true }).click();
    await picker.waitFor({ state: "hidden" });
    await editor.getByLabel("Sets for exercise 5").selectOption("4");
    await editor.getByLabel("Reps for exercise 5").selectOption("6-8");
    // A rep scheme that isn't in the list can still be typed.
    await editor.getByLabel("Reps for exercise 4").selectOption("__other");
    await editor.getByLabel("Reps for exercise 4, typed").fill("12 each side");
    await editor.getByRole("button", { name: "Save workout" }).click();
    await editor.getByText("Workout saved").waitFor();
    const pw1 = await db.planWorkout.findUnique({ where: { id: pw0.id }, include: { exercises: { orderBy: { order: "asc" } } } });
    assert.deepEqual(pw1.days, [1, 4]);
    assert.equal(pw1.focus, "Chest, back, shoulders");
    assert.deepEqual(pw1.exercises.slice(3).map((e) => [e.name, e.sets, e.reps]), [["Lat Pulldown", 3, "12 each side"], ["Romanian Deadlift", 4, "6-8"]]);

    // Copy the block into a second phase and name it.
    const firstBlock = new URL(coach.url()).searchParams.get("block");
    await coach.getByRole("button", { name: "Copy to a new block" }).click();
    await coach.waitForURL((u) => !!u.searchParams.get("block") && u.searchParams.get("block") !== firstBlock);
    assert.equal(await coach.getByLabel("Block name").inputValue(), "Accumulation (copy)", "the form shows the new block, not the last one");
    await coach.getByLabel("Block name").fill("Strength");
    await coach.getByRole("button", { name: "Save block" }).click();
    await coach.getByText("Block saved").waitFor();
    const blocks = await db.planBlock.findMany({ where: { plan: { clientId: profA.id } }, orderBy: { order: "asc" }, include: { workouts: { include: { exercises: true } } } });
    assert.deepEqual(blocks.map((b) => [b.name, b.weeks, b.workouts.length]), [["Accumulation", 4, 1], ["Strength", 4, 1]]);
    assert.equal(blocks[1].workouts[0].exercises.length, 5, "the copy has every exercise");

    await coach.goto(`/coach/clients/${profA.id}?view=nutrition`);
    await coach.getByLabel("Calorie target (kcal)").fill("2410");
    await coach.getByLabel("Protein (g)").fill("185");
    await coach.getByLabel("Fat (g)").fill("70");
    await coach.getByLabel("Daily step goal").fill("9000");
    await shows(coach.getByText("260", { exact: false }).first(), "carbs = 260 g");
    await coach.getByRole("button", { name: "Review targets" }).click();
    await coach.getByText("Review before saving").waitFor();
    await coach.getByRole("button", { name: "Save to profile" }).click();
    await coach.getByText("Targets saved").waitFor();
    const t = await db.nutritionTarget.findFirst({ where: { clientId: profA.id } });
    assert.deepEqual([t.calories, t.proteinG, t.carbsG, t.fatG, t.stepGoal], [2410, 185, 260, 70, 9000]);

    // Maintenance & goal: formula → fat-loss target → fills the macro calculator (not saved, so targets stay 2410).
    await coach.getByRole("group", { name: "Sex", exact: true }).getByRole("button", { name: "Male", exact: true }).click();
    await coach.getByLabel("Age", { exact: true }).fill("30");
    await coach.getByLabel("Height in cm").fill("180");
    await coach.getByLabel("Weight (kg)").fill("80");
    await coach.getByRole("radio", { name: /Moderately active/ }).click();
    await coach.getByRole("button", { name: /From the formula/ }).getByText("2,760").waitFor();
    await coach.getByRole("group", { name: "Goal", exact: true }).getByRole("button", { name: "Fat loss" }).click();
    await coach.getByRole("group", { name: "Pace", exact: true }).getByRole("button", { name: /^Steady/ }).click();
    await coach.getByText("−410 kcal a day", { exact: false }).waitFor();
    await coach.getByRole("button", { name: "Use these numbers" }).click();
    await coach.getByText("Their details are saved.").waitFor();
    await coach.getByText("Filled in from Maintenance & goal", { exact: false }).waitFor();
    assert.deepEqual(
      [await coach.getByLabel("Calorie target (kcal)").inputValue(), await coach.getByLabel("Protein (g)").inputValue(), await coach.getByLabel("Fat (g)").inputValue()],
      ["2350", "160", "64"],
      "2,760 − 15% = 2,350 kcal; 2.0 g/kg protein and 0.8 g/kg fat on 80 kg",
    );
    const body = await db.clientProfile.findUnique({ where: { id: profA.id } });
    assert.deepEqual([body.sex, body.heightCm, body.activityLevel, body.bodyFatPct], ["MALE", 180, "MODERATE", null]);
    assert.ok(Math.abs(new Date().getFullYear() - 30 - body.birthYear) <= 1, "age stored as a birth year");
    await coach.reload();
    assert.equal(await coach.getByLabel("Age", { exact: true }).inputValue(), "30", "their details are remembered");
    assert.equal(await coach.getByRole("radio", { name: /Moderately active/ }).getAttribute("aria-checked"), "true");
    assert.equal((await db.nutritionTarget.findFirst({ where: { clientId: profA.id }, orderBy: { createdAt: "desc" } })).calories, 2410, "nothing saved until Review");

    await coach.goto(`/coach/clients/${profA.id}?view=tasks`);
    await coach.getByLabel("Task").fill("Walk after dinner");
    await coach.getByRole("button", { name: "Assign task" }).click();
    await coach.getByText("Task assigned").waitFor();
  });

  await step("Client A: Today shows workout, targets, task; Log Steps is one tap", async () => {
    await A.goto("/app");
    await A.getByText("Use it like an app.").waitFor();
    await A.getByRole("button", { name: "Hide this tip" }).click();
    await A.reload();
    await A.getByRole("heading", { name: "Upper A" }).waitFor();
    assert.equal(await A.getByText("Use it like an app.").count(), 0, "tip stays hidden once dismissed");
    await shows(A.getByRole("heading", { name: "Upper A" }));
    await shows(A.getByText("kcal to go"), "nothing eaten yet: what's left, not a dash");
    await shows(A.getByText("2,410", { exact: true }).first());
    await shows(A.getByText("Walk after dinner"));
    await A.getByRole("button", { name: "Log Steps" }).click();
    await A.getByLabel("Steps today").fill("10432");
    await A.getByRole("button", { name: "Save steps" }).click();
    await A.getByText("Steps saved").waitFor();
    await A.waitForTimeout(1200);
    await A.reload();
    await shows(A.getByText("10,432").first());
  });

  await step("Client A logs a workout, then sees last time on the next one", async () => {
    await A.goto("/app");
    await A.getByRole("link", { name: "Start Upper A" }).click();
    await A.getByText("First time logging this one.").first().waitFor();
    await A.getByLabel("Bench Press set 1 weight in kg").fill("60");
    await A.getByLabel("Bench Press set 1 reps").fill("8");
    await A.getByLabel("Bench Press set 2 weight in kg").fill("62.5");
    await A.getByLabel("Bench Press set 2 reps").fill("6");
    // No signal when they tap save: a calm message, and every set they typed stays on screen.
    await A.context().setOffline(true);
    await A.getByRole("button", { name: /Finish/ }).click();
    await shows(A.getByText(/No signal right now\. Nothing is lost/), "offline save keeps the workout");
    assert.equal(await A.getByLabel("Bench Press set 2 weight in kg").inputValue(), "62.5", "typed sets kept");
    await A.context().setOffline(false);
    await A.getByRole("button", { name: /Finish/ }).click();
    await A.waitForURL(/logged=/);
    // The summary of the session just saved: 60×8 + 62.5×6 = 855 kg over 2 sets of 1 exercise.
    const summary = A.getByRole("status").filter({ has: A.getByRole("heading", { name: "Upper A done" }) });
    await shows(summary, "workout summary shown");
    assert.match((await summary.innerText()).replace(/\s+/g, " "), /Exercises 1 Sets 2 kg lifted 855/i, "summary adds up the session");
    const pwId = (await db.planWorkout.findFirst({ where: { plan: { clientId: profA.id } } })).id;
    clients.A.planWorkoutId = pwId;
    await A.goto(`/app/training/log/${pwId}`);
    await shows(A.getByText("60kg × 8, 62.5kg × 6"), "last time shown");
    await A.goto("/app/progress?tab=lifts");
    await shows(A.getByText(/60kg × 8|62\.5kg × 6/).first(), "lift history shown");
  });

  await step("No signal: a page that can't load shows the offline screen, then comes back by itself", async () => {
    await A.goto("/app");
    // The service worker installs a moment after the page loads and keeps just the offline page.
    await A.waitForFunction(async () => !!(await caches.match("/offline.html")), null, { timeout: 20000 });
    await A.context().setOffline(true);
    await A.goto("/app/progress").catch(() => {});
    await shows(A.getByRole("heading", { name: "You're offline" }), "branded offline page");
    await A.getByRole("button", { name: "Try again" }).click();
    await shows(A.getByText("Still no signal"), "says it's still offline");
    await A.context().setOffline(false); // the page reloads itself when the signal is back
    await shows(A.getByRole("heading", { name: "Progress" }), "back online");
  });

  await step("Client A's Training page: pick a block, week and day; today's session is ticked off", async () => {
    await A.goto("/app/training");
    await A.getByText("Week 1 of 8").waitFor();
    const days = A.getByRole("group", { name: "Days" });
    assert.match(await days.getByRole("button", { pressed: true }).innerText(), /^day 4\s+upper a$/i, "opens on the next session (day 1 is logged)");
    await days.getByRole("button", { name: /Day 1/ }).click();
    const session = A.locator("section[aria-live]");
    await session.getByRole("heading", { name: "Upper A" }).waitFor();
    await shows(session.getByText("Done", { exact: true }), "day 1 done this week");
    await shows(session.getByText("Chest, back, shoulders"), "focus shown");
    await shows(session.getByText("4 × 6-8"), "sets × reps from the pickers");
    await shows(session.getByRole("link", { name: "Log Upper A again" }));
    await days.getByRole("button", { name: /Day 2/ }).click();
    await session.getByRole("heading", { name: "Rest" }).waitFor();
    await A.getByRole("group", { name: "Blocks" }).getByRole("button", { name: /Strength/ }).click();
    await shows(A.getByRole("group", { name: "Weeks" }).getByRole("button", { name: "Week 5" }), "block 2 shows weeks 5-8");
    await days.getByRole("button", { name: /Day 4/ }).click();
    await session.getByText(/Week 5 starts/).waitFor();
  });

  await step("Client A logs daily totals and a private photo; tapping the chart reads a day, unlogged days stay blank", async () => {
    await A.goto("/app/nutrition");
    await A.getByLabel("Calories (kcal)").fill("2350");
    await A.getByLabel("Protein (g)").fill("190");
    await A.getByLabel("Body weight (kg)").fill("84.2");
    await A.getByRole("button", { name: /^Save today/ }).click();
    await A.getByText("Log saved").waitFor();
    await A.goto("/app/progress");
    const chart = A.locator("svg[role=img][tabindex='0']");
    await chart.waitFor(); // boundingBox() doesn't wait for the chart to draw
    const box = await chart.boundingBox();
    await A.mouse.click(box.x + box.width - 60, box.y + box.height / 2); // today (right edge)
    await A.getByText("2,350").first().waitFor();
    await A.mouse.click(box.x + 20, box.y + box.height / 2); // 30 days ago: nothing logged
    await A.getByText("Not logged").waitFor();
    await A.goto("/app/progress?tab=photos");
    await A.getByText("+ Upload a progress photo").click();
    await A.locator("input[type=file]").setInputFiles({ name: "front.png", mimeType: "image/png", buffer: PNG });
    await A.getByRole("button", { name: "Upload photo" }).click();
    await A.getByText("Photo uploaded").waitFor();
    const r = await A.request.get((await db.progressPhoto.findFirst({ where: { clientId: profA.id } })).id.replace(/^/, "/api/photos/"));
    assert.equal(r.status(), 200);
  });

  await step("Client A logs food: common food, product search, barcode, own food from a label, quick add", async () => {
    await A.goto("/app");
    await A.getByRole("link", { name: "Log Food" }).click();
    await A.waitForURL(/\/app\/nutrition\/add/);
    // A common food from the built-in list
    await A.getByLabel("Search foods").fill("banana");
    await A.getByRole("button", { name: "Search" }).click();
    await A.getByRole("button", { name: /^Banana/ }).click();
    await A.getByRole("button", { name: /^Add to/ }).click();
    await A.waitForURL(/added=1/);
    await A.getByText("Added to your food diary.").waitFor();
    // A supermarket product from the food database, into Breakfast, by grams
    await A.getByRole("link", { name: "Add food to Breakfast" }).click();
    await A.getByLabel("Search foods").fill("yogurt");
    await A.getByRole("button", { name: "Search" }).click();
    await A.getByRole("button", { name: /Greek Style Yogurt/ }).click();
    await A.getByRole("button", { name: "Grams" }).click();
    await A.getByLabel("Amount in g").fill("200");
    await A.getByText("120", { exact: true }).waitFor(); // 60 kcal per 100 g x 200 g
    await A.getByRole("button", { name: "Add to breakfast" }).click();
    await A.waitForURL(/added=1/);
    // Barcode typed in by hand, 2 servings, into Snacks
    await A.getByRole("link", { name: "Add food to Snacks" }).click();
    await A.getByRole("tab", { name: "Scan" }).click();
    await A.getByLabel("Barcode number").fill("5000000000029");
    await A.getByRole("button", { name: "Look up" }).click();
    await A.getByRole("heading", { name: "Chocolate Protein Bar" }).waitFor();
    await A.getByLabel("Number of servings").fill("2");
    await A.getByRole("button", { name: "Add to snacks" }).click();
    await A.waitForURL(/added=1/);
    // Unknown barcode: create it from the label once, then log it
    await A.getByRole("link", { name: "Add food to Snacks" }).click();
    await A.getByRole("tab", { name: "Scan" }).click();
    await A.getByLabel("Barcode number").fill("5012345678900");
    await A.getByRole("button", { name: "Look up" }).click();
    await A.getByText("That barcode isn't in the database yet").waitFor();
    assert.equal(await A.getByLabel("Barcode (optional)").inputValue(), "5012345678900");
    await A.getByLabel("Food name").fill(`Homemade flapjack ${run}`);
    await A.getByLabel("Calories per 100 g").fill("420");
    await A.getByLabel("Protein (g) per 100 g").fill("8");
    await A.getByLabel("Carbs (g) per 100 g").fill("55");
    await A.getByLabel("Fat (g) per 100 g").fill("18");
    await A.getByLabel("Serving size (g, optional)").fill("50");
    await A.getByLabel("Serving name (optional)").fill("1 square");
    await A.getByRole("button", { name: "Save food" }).click();
    await A.getByRole("heading", { name: `Homemade flapjack ${run}` }).waitFor();
    await A.getByRole("button", { name: "Add to snacks" }).click();
    await A.waitForURL(/added=1/);
    // Quick add for a meal out, into Dinner
    await A.getByRole("link", { name: "Add food to Dinner" }).click();
    await A.getByRole("tab", { name: "Quick add" }).click();
    await A.getByLabel("What was it? (optional)").fill("Chicken wrap, meal out");
    await A.getByLabel("Calories").fill("650");
    await A.getByLabel("Protein (g)").fill("40");
    await A.getByRole("button", { name: "Add to dinner" }).click();
    await A.waitForURL(/added=1/);

    // Totals: banana 107 + yogurt 120 + 2 bars 420 + flapjack 210 + wrap 650 = 1507 kcal
    const day = todayLondon();
    const log = await db.dailyLog.findUnique({ where: { clientId_day: { clientId: profA.id, day } } });
    assert.equal(log.fromDiary, true, "totals come from the diary");
    assert.equal(log.calories, 1507);
    assert.equal(log.proteinG, Math.round(1.3 + 20 + 36 + 4 + 40));
    await A.getByText("1,507").first().waitFor();
    assert.equal(await A.getByLabel("Calories (kcal)").count(), 0, "manual totals hidden while the diary is used");
    // Remove the quick add: totals follow
    await A.getByRole("button", { name: "Remove Chicken wrap, meal out" }).click();
    await A.getByText("857").first().waitFor();
    assert.equal((await db.dailyLog.findUnique({ where: { clientId_day: { clientId: profA.id, day } } })).calories, 857);
    // Today screen uses the diary totals
    await A.goto("/app");
    await A.getByText("857").first().waitFor();
    // Recent foods make re-logging one tap
    await A.goto("/app/nutrition/add?meal=LUNCH");
    for (const n of ["Banana", "Greek Style Yogurt", "Chocolate Protein Bar", `Homemade flapjack ${run}`]) await A.getByRole("button", { name: new RegExp(n) }).first().waitFor();
    // When the classic product search is busy, the newer search answers instead
    await A.getByLabel("Search foods").fill("busy day");
    await A.getByRole("button", { name: "Search" }).click();
    await A.getByRole("button", { name: /Busy Day Oat Bar/ }).click();
    await A.getByRole("heading", { name: "Busy Day Oat Bar" }).waitFor();
    await A.getByText("Oatco").waitFor();
    await A.getByRole("button", { name: "Add to lunch" }).click();
    await A.waitForURL(/added=1/);
    assert.equal((await db.dailyLog.findUnique({ where: { clientId_day: { clientId: profA.id, day } } })).calories, 857 + 180);
  });

  await step("Barcode scanning with the phone camera reads a real barcode", async () => {
    const video = path.join(require("node:os").tmpdir(), `abz-barcode-${run}.y4m`);
    execFileSync("python3", [path.resolve("tests/e2e/make-barcode-video.py"), "5000000000012", video]);
    const camBrowser = await chromium.launch({
      args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-video-capture=${video}`],
    });
    try {
      const ctx = await camBrowser.newContext({ ...devices["iPhone 13"], baseURL: base, permissions: ["camera"] });
      const p = await ctx.newPage();
      await login(p, clients.A.email, clients.A.password);
      await p.goto("/app/nutrition/add?meal=BREAKFAST");
      await p.getByRole("tab", { name: "Scan" }).click();
      await p.getByRole("heading", { name: "Greek Style Yogurt" }).waitFor({ timeout: 20000 });
    } finally {
      await camBrowser.close();
      fs.rmSync(video, { force: true });
    }
  });

  await step("Client A submits a check-in", async () => {
    await A.goto("/app");
    await A.getByRole("link", { name: /Start check-in/i }).first().click();
    await A.getByLabel("Body weight (kg)").fill("84.1");
    for (const n of ["sleepQuality", "energy", "trainingRating", "nutritionRating"]) await A.locator(`label:has(input[name=${n}][value="4"])`).click();
    await A.getByLabel("Wins this period").fill(`Hit every session ${run}`);
    await A.getByLabel("Struggles").fill("Weekend snacking");
    await A.getByRole("button", { name: "Send check-in" }).click();
    await A.waitForURL(/sent=1/);
    await shows(A.getByRole("status").filter({ has: A.getByRole("heading", { name: /^Thanks, / }) }), "thank-you card shown");
    await A.getByText("Awaiting reply").first().waitFor();
    const note = mailsTo(COACH_EMAIL).at(-1);
    assert.ok(note && note.subject === `New check-in from ${clients.A.name}`, "coach emailed about the check-in");
    assert.ok(!note.text.includes(`Hit every session ${run}`) && !note.text.includes("84.1"), "no health details in the email");
  });

  await step("Coach sees it needs a reply, opens progress + check-in side by side, replies", async () => {
    await coach.goto("/coach");
    const row = coach.getByRole("link", { name: new RegExp(clients.A.name) });
    await shows(row.getByText("Needs reply"));
    await row.click();
    await coach.getByText("This week so far").waitFor();
    await coach.getByText(`Hit every session ${run}`).waitFor();
    await coach.goto(coach.url().split("?")[0] + "?view=logs");
    await coach.getByRole("heading", { name: "Food diary" }).waitFor();
    await coach.getByText(`Homemade flapjack ${run}`).waitFor();
    await coach.goBack();
    await coach.getByLabel("Reply").fill("Great week. Keep it up.");
    await coach.getByRole("button", { name: "Send reply" }).click();
    await coach.getByText("Reply sent").waitFor();
    await A.goto("/app/check-ins");
    await A.getByText("Coach replied").first().click();
    await A.getByText("Great week. Keep it up.").waitFor();
    const note = mailsTo(clients.A.email).at(-1);
    assert.ok(note && note.subject === "ABZ replied to your check-in", "client emailed about the reply");
    assert.ok(!note.text.includes("Great week"), "reply text isn't in the email");
  });

  await step("Visitor applies on the site; coach reviews, accepts and invites; they sign up with their application attached", async () => {
    const C = { name: `Charlie Lead ${run}`, email: `charlie.${run}@test.coachedbyabz.com`, password: "charlie-password-123", instagram: "charlie lifts!", about: `Want to add size before summer ${run}`, injuries: "Old knee injury, fine now", age: 29, sex: "FEMALE", ft: 5, inches: 6, underageFirst: true };
    clients.C = C;
    const v = await (await phone()).newPage();
    await v.goto("/");
    await v.getByRole("link", { name: "Apply for Online Coaching" }).first().click();
    await v.waitForURL(/\/apply$/);
    assert.equal(await v.getByText("Health check").count(), 0, "no health questions on the form");
    // You can't skip a required answer, each box says what's wrong with it, and Back keeps answers.
    await v.getByText("Step 1 of 9").waitFor();
    await nextQ(v);
    await v.getByText("Enter your name.").waitFor();
    await v.getByLabel("What's your name?").fill(C.name);
    await v.getByLabel("What's your email?").fill("not-an-email");
    await v.getByLabel("What's your email?").press("Enter");
    await v.getByText("Enter a valid email address.").waitFor();
    await v.getByLabel("What's your email?").fill(C.email);
    await v.getByLabel("What's your Instagram?").fill(C.instagram);
    await nextQ(v);
    await v.getByText("Check your Instagram username.").waitFor();
    await shows(v.getByText("Step 1 of 9"), "stays on the details screen");
    assert.equal(await v.getByLabel("Phone or WhatsApp (optional)").count(), 0, "no phone/WhatsApp field");
    await v.getByLabel("What's your Instagram?").fill("https://www.instagram.com/Charlie_Lifts/?hl=en");
    await nextQ(v);
    await v.getByText("Step 2 of 9").waitFor();
    await v.getByRole("button", { name: "Back" }).click();
    assert.equal(await v.getByLabel("What's your email?").inputValue(), C.email, "answers kept when going back");
    assert.equal(await v.getByLabel("What's your name?").inputValue(), C.name);
    await nextQ(v);
    await finishApplication(v, { ...C, program: "transformation", budget: "1000-2500" });
    // If an answer goes missing before sending, it goes back to that question.
    await v.locator('input[name="budget"]').evaluateAll((els) => els.forEach((el) => (el.checked = false)));
    await v.getByRole("button", { name: "Send application" }).click();
    await v.getByText("Choose how much you're willing to invest.").waitFor();
    await v.getByText("Step 8 of 9").waitFor();
    await pickChip(v, "budget", "1000-2500");
    await nextQ(v);
    await v.getByRole("button", { name: "Send application" }).click();
    await v.getByRole("heading", { name: "Thanks for applying" }).waitFor();
    const lead = await db.lead.findFirst({ where: { email: C.email } });
    assert.deepEqual([lead.sex, lead.heightCm, lead.birthYear], ["FEMALE", 167.6, Number(todayLondon().slice(0, 4)) - 29], "age, sex and height stored (5 ft 6 in = 167.6 cm)");
    assert.ok(lead && lead.status === "NEW" && lead.injuries === C.injuries && lead.instagram === "charlie_lifts" && lead.budget === "1000-2500" && lead.program === "transformation" && Object.keys(lead.health).length === 0 && lead.consentAt, "application stored");
    leadId = lead.id;
    const note = mailsTo(COACH_EMAIL).at(-1);
    assert.equal(note.subject, `New application from ${C.name}`);
    assert.ok(!note.text.includes("knee") && !note.text.includes("summer"), "no answers in the email");
    // From a programme card: that programme is chosen for them, and the coach sees if their budget is short of it.
    const D = { name: `Dana Card ${run}`, email: `dana.${run}@test.coachedbyabz.com`, fromProgrammeCard: true, budget: "0-500" };
    await v.goto("/coaching");
    await v.getByRole("link", { name: "Apply for Elite" }).click();
    await v.waitForURL(/\/apply\?program=elite$/);
    await v.getByText("You're applying for").waitFor();
    await v.getByText("ABZ Elite", { exact: true }).waitFor();
    await v.getByText("Step 1 of 8").waitFor();
    await fillApplication(v, D);
    await v.getByRole("button", { name: "Send application" }).click();
    await v.getByRole("heading", { name: "Thanks for applying" }).waitFor();
    const dana = await db.lead.findFirst({ where: { email: D.email } });
    assert.ok(dana && dana.program === "elite" && dana.budget === "0-500", "programme from the card stored");
    await coach.goto(`/coach/leads/${dana.id}`);
    await coach.getByText("Their budget (£0 – £500) is below Elite.").waitFor();
    await db.lead.delete({ where: { id: dana.id } });
    // A spam bot fills in the hidden field: it looks sent, but nothing is stored.
    const spamEmail = `spam.${run}@test.coachedbyabz.com`;
    await v.goto("/apply");
    await fillApplication(v, { name: "Spam Bot", email: spamEmail });
    await v.locator('input[name="website"]').evaluate((el) => (el.value = "https://buy-now.example"));
    await v.getByRole("button", { name: "Send application" }).click();
    await v.getByRole("heading", { name: "Thanks for applying" }).waitFor();
    assert.equal(await db.lead.count({ where: { email: spamEmail } }), 0, "spam not stored");
    await v.context().close();

    // Coach reviews it
    await coach.goto("/coach");
    await coach.getByRole("link", { name: /new application/ }).click();
    await coach.waitForURL(/\/coach\/leads/);
    assert.match(await coach.getByRole("link", { name: new RegExp(C.name) }).innerText(), /£1,000 – £2,500[\s\S]*In budget/, "investment shown in the list");
    // A budget filter: below-price applications can be hidden or shown on their own.
    const below = await db.lead.create({
      data: { coachId: (await db.user.findUnique({ where: { email: COACH_EMAIL } })).id, name: `Low Budget ${run}`, email: `low.${run}@test.coachedbyabz.com`, goal: "fat", experience: "beginner", daysPerWeek: 3, trainsAt: "home", about: "Want to lose a bit of weight", health: {}, budget: "0-500", consentAt: new Date() },
    });
    await coach.reload();
    assert.match(await coach.getByRole("link", { name: new RegExp(`Low Budget ${run}`) }).innerText(), /Below price/);
    await coach.getByRole("link", { name: "In budget", exact: true }).click();
    await coach.waitForURL(/budget=in/);
    await coach.getByRole("link", { name: new RegExp(C.name) }).waitFor();
    assert.equal(await coach.getByRole("link", { name: new RegExp(`Low Budget ${run}`) }).count(), 0, "below-price lead hidden");
    await coach.getByRole("link", { name: "Below your prices", exact: true }).click();
    await coach.waitForURL(/budget=below/);
    await coach.getByRole("link", { name: new RegExp(`Low Budget ${run}`) }).waitFor();
    assert.equal(await coach.getByRole("link", { name: new RegExp(C.name) }).count(), 0);
    await db.lead.delete({ where: { id: below.id } });
    await coach.getByRole("link", { name: "All", exact: true }).click();
    
    await coach.getByRole("link", { name: new RegExp(C.name) }).click();
    await coach.getByText("Old knee injury, fine now").waitFor();
    await coach.getByText("168 cm (5 ft 6 in)").waitFor();
    await coach.getByText("£1,000 – £2,500").waitFor();
    await coach.getByText("Fits up to Elite (£2,499)").waitFor();
    await coach.getByText("or 3 × £833.00 with Klarna", { exact: true }).waitFor();
    await coach.getByText("ABZ Transformation", { exact: true }).waitFor();
    await coach.getByText("£1,499 · or 3 × £499.67 with Klarna").waitFor();
    assert.equal(await coach.getByText("Health check").count(), 0, "no health section for new applications");
    assert.equal(await coach.getByRole("link", { name: "Instagram", exact: true }).getAttribute("href"), "https://www.instagram.com/charlie_lifts/");
    assert.equal(await coach.getByRole("link", { name: "WhatsApp" }).count(), 0, "no WhatsApp button");
    await coach.getByRole("button", { name: "Contacted", exact: true }).click();
    await coach.getByRole("button", { name: "Contacted", exact: true, pressed: true }).waitFor();
    assert.equal((await db.lead.findUnique({ where: { id: leadId } })).status, "CONTACTED");
    await coach.getByLabel("Notes").fill("Called, starting Monday");
    await coach.getByRole("button", { name: "Save notes" }).click();
    await coach.getByText("Notes saved.").waitFor();
    await coach.getByRole("button", { name: /^Accept Charlie/ }).click();
    await coach.getByText(`Accepted. Invite emailed to ${C.email}`).waitFor();
    const link = await coach.getByLabel("Link").inputValue();
    const invite = mailsTo(C.email).at(-1);
    assert.ok(invite && linkIn(invite) === link, "invite emailed to the applicant");
    assert.equal((await db.lead.findUnique({ where: { id: leadId } })).status, "ACCEPTED");

    // They sign up from the invite
    const p = await (await phone()).newPage();
    await p.goto(link.replace(/^https?:\/\/[^/]+/, base));
    await p.getByLabel("Password", { exact: true }).fill(C.password);
    await p.getByLabel("Confirm password").fill(C.password);
    await p.locator('input[name="terms"]').check();
    await p.locator('input[name="consent"]').check();
    await p.getByRole("button", { name: "Create my account" }).click();
    await p.waitForURL(/\/app/);
    const prof = await db.clientProfile.findFirst({ where: { user: { email: C.email } }, include: { lead: true } });
    assert.equal(prof.goal, "MUSCLE_GAIN", "goal taken from the application");
    assert.equal(prof.lead?.id, leadId, "application linked to the client");
    assert.deepEqual([prof.sex, prof.heightCm, prof.birthYear], ["FEMALE", 167.6, lead.birthYear], "age, sex and height copied to their profile");
    clients.C.page = p;
    clients.C.profileId = prof.id;

    // Coach sees the application on their profile, and it's in their data download
    await coach.goto(`/coach/clients/${prof.id}?view=profile`);
    await coach.getByText("Their application").click();
    await coach.getByText(C.about).waitFor();
    const exp = await unzip(await coach.request.get(`/api/export/client/${prof.id}`));
    assert.equal(exp.json.application.injuries, C.injuries);

    // Deleting a spam application that got through
    const spam = await db.lead.create({
      data: { coachId: lead.coachId, name: "Junk", email: `junk.${run}@test.coachedbyabz.com`, goal: "fat", experience: "beginner", daysPerWeek: 3, trainsAt: "gym", about: "junk junk junk", health: {}, consentAt: new Date() },
    });
    await coach.goto(`/coach/leads/${spam.id}`);
    await coach.getByText("Delete application").click();
    await coach.getByRole("button", { name: "Delete permanently" }).click();
    await coach.waitForURL(/deleted=1/);
    assert.equal(await db.lead.count({ where: { id: spam.id } }), 0);
  });

  await step("Community chat: clients opt in, chat, react and report; coach pins, deletes and removes; leaving deletes messages", async () => {
    const aName = `Alpha-${run}`, bName = `Bravo-${run}`;
    const aMsg = `First workout done this week ${run}`, bMsg = `Bravo says hi ${run}`;
    assert.equal((await A.request.get("/api/community")).status(), 404, "can't read before joining");
    await A.goto("/app");
    await A.getByRole("link", { name: /Join the group chat/ }).click();
    await A.waitForURL(/\/app\/community/);
    await A.getByText("Your logs, photos and check-ins always stay private").waitFor();
    await joinCommunity(A, aName);
    await sendChat(A, aMsg);

    // B joins, sees A's message, reacts; A sees the reaction appear without refreshing.
    await joinCommunity(B, bName);
    await B.getByText(aMsg).waitFor();
    await B.getByRole("button", { name: new RegExp(`Message from ${aName}`) }).click();
    await B.getByRole("button", { name: "React 💪" }).click();
    await A.getByRole("button", { name: "💪 1" }).waitFor({ timeout: 15000 });
    // B reports it to the coach
    B.once("dialog", (d) => d.accept());
    await B.getByRole("button", { name: new RegExp(`Message from ${aName}`) }).click();
    await B.getByRole("button", { name: "Report", exact: true }).click();
    await until(async () => (await db.communityReport.count({ where: { message: { body: aMsg } } })) === 1);

    // Coach sees unread messages, posts and pins an announcement
    await coach.goto("/coach");
    await coach.getByRole("link", { name: /^Chat, \d+ unread$/ }).click();
    await coach.waitForURL(/\/coach\/community/);
    await coach.getByText(aMsg).waitFor();
    await sendChat(coach, `Welcome everyone! Post your wins here ${run}`);
    await coach.getByRole("button", { name: /Message from you/ }).last().click();
    await coach.getByRole("button", { name: "Pin", exact: true }).click();
    await A.getByText(/Pinned by/).waitFor({ timeout: 15000 });

    // Coach deletes the reported message from the Reports tab; it disappears for A
    await coach.goto("/coach/community?tab=reports");
    await coach.getByText(aMsg).waitFor();
    await coach.getByRole("button", { name: "Delete message" }).click();
    await until(async () => (await db.communityMessage.count({ where: { body: aMsg } })) === 0);
    await A.getByText(aMsg).waitFor({ state: "detached", timeout: 15000 });

    // Coach removes B: B can no longer read; then allows B back
    await sendChat(B, bMsg);
    await coach.goto("/coach/community?tab=members");
    await coach.locator("li").filter({ hasText: bName }).getByRole("button", { name: "Remove" }).click();
    await coach.locator("li").filter({ hasText: bName }).getByRole("button", { name: "Allow back" }).waitFor();
    assert.equal((await B.request.get("/api/community")).status(), 404, "removed member can't read");
    await B.goto("/app/community");
    await B.getByText("You've been removed from the community").waitFor();
    await coach.locator("li").filter({ hasText: bName }).getByRole("button", { name: "Allow back" }).click();
    await coach.locator("li").filter({ hasText: bName }).getByRole("button", { name: "Remove" }).waitFor();
    assert.equal((await B.request.get("/api/community")).status(), 200, "allowed back");

    // Photos: B posts one with a caption. Location data is stripped; only members and the coach can see it.
    const sharp = require(path.resolve("node_modules/sharp"));
    const jpegWithGps = await sharp({ create: { width: 2400, height: 1600, channels: 3, background: { r: 200, g: 160, b: 40 } } })
      .jpeg()
      .withExif({ IFD0: { Make: "TestPhone", Model: "X" }, IFD3: { GPSLatitudeRef: "N", GPSLatitude: "51/1 30/1 0/1", GPSLongitudeRef: "W", GPSLongitude: "0/1 7/1 0/1" } })
      .toBuffer();
    assert.ok((await sharp(jpegWithGps).metadata()).exif, "test photo starts with location data");
    await B.goto("/app/community");
    await B.locator('input[type="file"]').setInputFiles({ name: "gym.jpg", mimeType: "image/jpeg", buffer: jpegWithGps });
    await B.getByAltText("Photo to send").waitFor();
    await B.getByLabel("Message", { exact: true }).fill(`Leg day done ${run}`);
    await B.getByRole("button", { name: "Send", exact: true }).click();
    const photoImg = B.getByAltText(`Photo: Leg day done ${run}`);
    await photoImg.waitFor();
    const photoUrl = await photoImg.getAttribute("src");
    const photoMsg = await db.communityMessage.findFirst({ where: { body: `Leg day done ${run}` } });
    assert.ok(photoMsg.imageKey && photoMsg.imageW <= 1600 && photoMsg.imageH <= 1600, "photo stored and resized");
    const served = await B.request.get(photoUrl);
    assert.equal(served.status(), 200);
    assert.equal(served.headers()["content-type"], "image/jpeg");
    const meta = await sharp(await served.body()).metadata();
    assert.ok(!meta.exif, "location and camera details removed");
    assert.ok(meta.width <= 1600, "resized");
    assert.equal((await coach.request.get(photoUrl)).status(), 200, "coach can see it");
    assert.equal((await clients.C.page.request.get(photoUrl)).status(), 404, "non-member can't see the photo");
    const anonPhoto = await browser.newContext({ baseURL: base });
    assert.equal((await anonPhoto.request.get(photoUrl)).status(), 404, "logged-out can't see the photo");
    await anonPhoto.close();
    // Tap to view full size
    await B.getByRole("button", { name: /Message from you/ }).last().click();
    await B.getByRole("button", { name: "View photo" }).click();
    await B.getByAltText("Full size photo").waitFor();
    await B.getByRole("button", { name: "Close photo" }).click();
    // A file that isn't a photo is refused
    await B.locator('input[type="file"]').setInputFiles({ name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("not a photo") });
    await B.getByAltText("Photo to send").waitFor();
    await B.getByRole("button", { name: "Send", exact: true }).click();
    await B.getByText("Send a JPG, PNG or WebP photo.").waitFor();
    await B.getByRole("button", { name: "Remove photo" }).click();
    // Deleting the message deletes the photo file
    const photoPath = path.join(storageRoot, photoMsg.imageKey);
    assert.ok(fs.existsSync(photoPath), "photo file stored");
    B.once("dialog", (d) => d.accept());
    await B.getByRole("button", { name: /Message from you/ }).last().click();
    await B.getByRole("button", { name: "Delete", exact: true }).click();
    await until(async () => !fs.existsSync(photoPath));
    assert.equal((await B.request.get(photoUrl)).status(), 404);

    // A client who never joined can't read it
    assert.equal((await clients.C.page.request.get("/api/community")).status(), 404, "non-member can't read");

    // A leaves: their messages and reactions are deleted
    await A.goto("/app/community");
    await sendChat(A, `Leaving soon ${run}`);
    await A.getByText("Settings", { exact: true }).click();
    await A.getByRole("button", { name: "Leave and delete my messages" }).click();
    await A.waitForURL(/left=1/);
    await A.getByText("You've left the community").waitFor();
    const aUser = await db.user.findUnique({ where: { email: clients.A.email } });
    assert.equal(await db.communityMessage.count({ where: { authorId: aUser.id } }), 0, "A's messages deleted");
    assert.equal(await db.communityReaction.count({ where: { userId: aUser.id } }), 0);
    assert.equal(await db.communityMember.count({ where: { userId: aUser.id } }), 0);
  });

  await step("Phone notifications: community (respecting each person's choice), check-in replies, expired devices removed", async () => {
    const r = await coach.request.get("/sw.js");
    assert.equal(r.status(), 200, "service worker served");
    assert.match(r.headers()["content-type"], /javascript/);
    const [coachUser, aUser, bUser, cUser] = await Promise.all(
      [COACH_EMAIL, clients.A.email, clients.B.email, clients.C.email].map((email) => db.user.findUnique({ where: { email } })),
    );
    const sub = (userId, name) =>
      db.pushSubscription.create({ data: { userId, endpoint: `https://push.example.test/${name}-${run}`, p256dh: "B".repeat(87), auth: "A".repeat(22) } });
    await Promise.all([sub(coachUser.id, "coach"), sub(aUser.id, "a"), sub(bUser.id, "b"), sub(cUser.id, "c"), sub(cUser.id, "expired/c")]);
    const C = clients.C.page;
    await joinCommunity(C, `Charlie-${run}`);

    // B posts: coach and C are notified (with a preview); B isn't; A (left the community) isn't.
    await sendChat(B, `Deadlift PB ${run}`);
    await until(async () => pushesTo(cUser.id).some((p) => p.body.includes(`Deadlift PB ${run}`)));
    await until(async () => pushesTo(coachUser.id).some((p) => p.body.includes(`Deadlift PB ${run}`)));
    const toC = pushesTo(cUser.id).find((p) => p.body.includes(`Deadlift PB ${run}`));
    assert.equal(toC.title, `Bravo-${run}`);
    assert.equal(toC.url, "/app/community");
    assert.equal(pushesTo(coachUser.id).find((p) => p.body.includes(`Deadlift PB ${run}`)).url, "/coach/community");
    assert.ok(!pushesTo(bUser.id).some((p) => p.body.includes(`Deadlift PB ${run}`)), "author not notified");
    assert.ok(!pushesTo(aUser.id).some((p) => p.body.includes(`Deadlift PB ${run}`)), "non-member not notified");
    await until(async () => (await db.pushSubscription.count({ where: { endpoint: { contains: `expired/c-${run}` } } })) === 0);

    // C chooses "ABZ only" on their Account page: other members' messages no longer notify them.
    await C.goto("/app/account");
    await C.getByRole("button", { name: "ABZ only" }).click();
    await until(async () => (await db.communityMember.findUnique({ where: { userId: cUser.id } })).notify === "coach");
    await sendChat(B, `Squat day ${run}`);
    await until(async () => pushesTo(coachUser.id).some((p) => p.body.includes(`Squat day ${run}`)));
    await new Promise((res) => setTimeout(res, 800));
    assert.ok(!pushesTo(cUser.id).some((p) => p.body.includes(`Squat day ${run}`)), "C not notified about other members");
    await coach.goto("/coach/community");
    await sendChat(coach, `Coach tip ${run}`);
    await until(async () => pushesTo(cUser.id).some((p) => p.body.includes(`Coach tip ${run}`)));
    assert.equal(pushesTo(cUser.id).find((p) => p.body.includes(`Coach tip ${run}`)).title, "ABZ (Coach)");

    // Coach replies to A's check-in: A is notified, without the reply text.
    await coach.goto(`/coach/clients/${profA.id}`);
    await coach.getByLabel("Reply").fill(`Private reply text ${run}`);
    await coach.getByRole("button", { name: "Send reply" }).click();
    await coach.getByText("Reply sent").waitFor();
    await until(async () => pushesTo(aUser.id).some((p) => p.title === "ABZ replied to your check-in"));
    const toA = pushesTo(aUser.id).find((p) => p.title === "ABZ replied to your check-in");
    assert.match(toA.url, /^\/app\/check-ins\//);
    assert.ok(!JSON.stringify(pushesTo(aUser.id)).includes(`Private reply text ${run}`), "no check-in text in notifications");

    // The settings card is on the Account page and in Coach settings
    await coach.goto("/coach/settings");
    await coach.getByRole("heading", { name: "Notifications" }).waitFor();
  });

  await step("Phone notifications: 'Send a test' reports what Apple actually said", async () => {
    const coachUser = await db.user.findUnique({ where: { email: COACH_EMAIL } });
    // A phone (Home Screen app) whose browser already holds a subscription with this endpoint.
    const device = async (endpoint, key) => {
      const page = await coachCtx.newPage();
      await page.addInitScript(
        ({ endpoint, key }) => {
          Object.defineProperty(navigator, "standalone", { get: () => true });
          Object.defineProperty(Notification, "permission", { get: () => "granted" });
          window.__unsubscribed = false;
          const sub = {
            endpoint,
            options: key ? { applicationServerKey: new Uint8Array(key).buffer } : {},
            toJSON: () => ({ endpoint, expirationTime: null, keys: { p256dh: "B".repeat(87), auth: "A".repeat(22) } }),
            unsubscribe: async () => (window.__unsubscribed = true),
          };
          navigator.serviceWorker.getRegistration = async () => ({ pushManager: { getSubscription: async () => (window.__unsubscribed ? null : sub) } });
        },
        { endpoint, key },
      );
      await page.goto("/coach/settings");
      return page;
    };
    const ok = await device(`https://push.example.test/coach-test-${run}`);
    await ok.getByRole("button", { name: "Send a test" }).click();
    await ok.getByText("Sent, and push.example.test accepted it.").waitFor();
    await until(async () => readPushes().some((p) => p.endpoint === `https://push.example.test/coach-test-${run}` && p.body === "Notifications are working. 💪"));
    assert.ok(!readPushes().some((p) => p.endpoint === `https://push.example.test/coach-${run}` && p.tag === "test"), "test goes to this device only");
    await ok.close();

    const refused = await device(`https://web.push.apple.com/refused/${run}`);
    await refused.getByRole("button", { name: "Send a test" }).click();
    await refused.getByText("Not delivered: Apple said “BadJwtToken” (403).").waitFor();
    await refused.close();

    const expired = await device(`https://web.push.apple.com/expired/${run}`);
    await expired.getByRole("button", { name: "Send a test" }).click();
    await expired.getByText("notification address had expired").waitFor();
    await expired.getByRole("button", { name: "Turn on notifications" }).waitFor();
    assert.equal(await db.pushSubscription.count({ where: { endpoint: `https://web.push.apple.com/expired/${run}` } }), 0);

    // A subscription made with an old key is cleared, ready to turn on again.
    await db.pushSubscription.create({ data: { userId: coachUser.id, endpoint: `https://web.push.apple.com/oldkey/${run}`, p256dh: "B".repeat(87), auth: "A".repeat(22) } });
    const oldKey = await device(`https://web.push.apple.com/oldkey/${run}`, Array.from({ length: 65 }, () => 7));
    await oldKey.getByRole("button", { name: "Turn on notifications" }).waitFor();
    assert.equal(await oldKey.evaluate(() => window.__unsubscribed), true);
    await until(async () => (await db.pushSubscription.count({ where: { endpoint: `https://web.push.apple.com/oldkey/${run}` } })) === 0);
    await oldKey.close();
  });

  await step("Coach sends a test email from Settings", async () => {
    await coach.goto("/coach/settings");
    await coach.getByRole("heading", { name: "Emails" }).waitFor();
    await coach.getByRole("button", { name: "Send me a test email" }).click();
    await coach.getByText(`Sent to ${COACH_EMAIL}.`).waitFor();
    const mail = mailsTo(COACH_EMAIL).find((m) => m.subject === "Test email from Coached by ABZ");
    assert.ok(mail, "test email sent to the coach");
    assert.match(linkIn(mail), /\/coach$/);
  });

  await step("Menu shows where everything is; Chat is labelled; the first-time tip shows once", async () => {
    // Coach: the tip explains the header, and stays gone once dismissed.
    await coach.goto("/coach/leads");
    const tip = coach.getByRole("note").filter({ hasText: "Where everything is" });
    await tip.waitFor();
    const html = async () => (await coach.request.get("/coach/leads")).text();
    assert.ok((await html()).includes("Where everything is"), "tip is in the page from the start, so nothing jumps");
    await tip.getByRole("button", { name: "Got it" }).click();
    await tip.waitFor({ state: "detached" });
    assert.ok(!(await html()).includes("Where everything is"), "once dismissed, the server leaves it out");
    await coach.reload();
    await coach.getByRole("heading", { name: "Leads" }).waitFor();
    assert.equal(await tip.count(), 0, "tip stays dismissed");

    // Chat has a visible label, not just an icon.
    assert.match(await coach.getByRole("banner").getByRole("link", { name: /^Chat/ }).innerText(), /Chat/);

    // The menu lists every area with what it's for, and marks where you are.
    await coach.getByRole("button", { name: "Menu" }).click();
    const menu = coach.getByRole("dialog", { name: "Menu" });
    await menu.waitFor();
    for (const n of ["Clients", "Invite a client", "Leads", "Check-ins", "Templates", "Group chat", "Settings", "Your website"])
      await shows(menu.getByRole("link", { name: new RegExp(`^${n}`) }).first(), n);
    assert.match(await menu.getByRole("link", { name: /^Leads/ }).getAttribute("aria-current"), /page/, "current page marked");
    assert.match(await menu.getByRole("link", { name: /^Templates/ }).innerText(), /Workouts you reuse/, "each item says what it's for");
    await shows(menu.getByRole("button", { name: "Log out" }), "log out is in the menu");
    // Shortcut straight to a section of Settings
    await menu.getByRole("link", { name: "Emails", exact: true }).click();
    await coach.waitForURL(/\/coach\/settings#emails$/);
    await menu.waitFor({ state: "hidden" });
    await coach.getByRole("heading", { name: "Emails" }).waitFor();
    // Settings has the same jump links at the top
    await coach.getByRole("navigation", { name: "On this page" }).getByRole("link", { name: "Password" }).click();
    await coach.waitForURL(/#password$/);
    // Esc closes the menu
    await coach.getByRole("button", { name: "Menu" }).click();
    await menu.waitFor();
    await coach.keyboard.press("Escape");
    await menu.waitFor({ state: "hidden" });

    // Client: same header; the menu has Account and the group chat.
    await B.goto("/app");
    await B.getByRole("note").filter({ hasText: "Finding your way around" }).waitFor();
    await B.getByRole("button", { name: "Menu" }).click();
    const cMenu = B.getByRole("dialog", { name: "Menu" });
    for (const n of ["Today", "Training", "Nutrition & steps", "Progress", "Check-ins", "Group chat", "Account"])
      await shows(cMenu.getByRole("link", { name: new RegExp(`^${n}`) }), n);
    assert.equal(await cMenu.getByRole("link", { name: /^Leads|^Templates|^Settings/ }).count(), 0, "no coach pages in a client's menu");
    await cMenu.getByRole("link", { name: /^Progress/ }).click();
    await B.waitForURL(/\/app\/progress$/);
    await cMenu.waitFor({ state: "hidden" });
  });

  await step("Private messages: coach and client message each other and send a voice note; nobody else can read them", async () => {
    const userA = await db.user.findUnique({ where: { email: clients.A.email } });
    const coachUser = await db.user.findUnique({ where: { email: COACH_EMAIL } });
    // Look for messages in the conversation itself, not the text still in the message box.
    const inThread = (pg, other, text) => pg.getByRole("list", { name: `Messages with ${other}` }).getByText(text);
    const waitFor = async (fn, msg) => {
      for (let i = 0; i < 30; i++) {
        if (await fn()) return;
        await new Promise((r) => setTimeout(r, 200));
      }
      assert.fail(msg);
    };
    // Coach writes from the client's Messages tab.
    await coach.goto(`/coach/clients/${profA.id}?view=messages`);
    await shows(coach.getByText("No messages yet."), "empty thread");
    await coach.getByLabel("Message Alpha").fill(`Great session today ${run}`);
    await coach.getByRole("button", { name: "Send", exact: true }).click();
    await shows(inThread(coach, "Alpha", `Great session today ${run}`), "coach sees their message");
    // The client is told who it's from, never what it says.
    await waitFor(() => pushesTo(userA.id).some((m) => m.title === "New message from ABZ"), "client notified");
    const note = pushesTo(userA.id).find((m) => m.title === "New message from ABZ");
    assert.ok(!JSON.stringify(note).includes("Great session"), "notification doesn't include the message");
    assert.equal(note.url, "/app/messages");
    // Today shows a card, and the menu shows a count.
    await A.goto("/app");
    await shows(A.getByRole("link", { name: /New message from ABZ/ }), "new-message card on Today");
    await A.getByRole("button", { name: /^Menu/ }).click();
    const link = A.getByRole("dialog", { name: "Menu" }).getByRole("link", { name: /^Messages/ });
    assert.match(await link.innerText(), /1\s*new/);
    await link.click();
    await A.waitForURL(/\/app\/messages/);
    await shows(inThread(A, "ABZ", `Great session today ${run}`), "client reads it");
    // Opening it marks it read, so the coach sees "Seen" (the coach's page checks every few seconds).
    await shows(coach.getByText("Seen"), "coach sees it was read");
    await A.goto("/app");
    assert.equal(await A.getByRole("link", { name: /New message from ABZ/ }).count(), 0, "card gone once read");

    // The client replies; the coach sees it on Clients and gets a notification.
    await A.goto("/app/messages");
    await A.getByLabel("Message ABZ").fill(`Thanks coach ${run}`);
    await A.getByRole("button", { name: "Send", exact: true }).click();
    await shows(inThread(A, "ABZ", `Thanks coach ${run}`), "client sees their reply");
    await waitFor(() => pushesTo(coachUser.id).some((m) => m.title === `New message from ${clients.A.name}`), "coach notified");
    await coach.goto("/coach");
    await shows(coach.getByRole("link", { name: /1 new message/ }), "new-message banner for the coach");
    await coach.goto("/coach/messages");
    await shows(coach.getByText(`Thanks coach ${run}`), "inbox shows the latest message");

    // A voice note, recorded on a phone (with a simulated microphone).
    const micBrowser = await chromium.launch({ args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"] });
    let voiceId;
    try {
      const ctx = await micBrowser.newContext({ ...devices["iPhone 13"], baseURL: base, permissions: ["microphone"] });
      const p = await ctx.newPage();
      await login(p, clients.A.email, clients.A.password);
      await p.goto("/app/messages");
      await p.getByRole("button", { name: "Record a voice note" }).click();
      await shows(p.getByText(/Recording 0:0/), "recording");
      await p.waitForTimeout(2300);
      await p.getByRole("button", { name: "Stop" }).click();
      await shows(p.getByRole("button", { name: /Play Your voice note/ }), "preview before sending");
      await p.getByRole("button", { name: "Send", exact: true }).click();
      await shows(p.getByRole("button", { name: /Play voice note from you/ }), "voice note in the thread");
      const dm = await db.directMessage.findFirst({ where: { clientId: profA.id, audioKey: { not: null } } });
      assert.ok(dm && dm.audioSeconds >= 1, "voice note saved with its length");
      voiceId = dm.id;
      const url = `/api/audio/m_${dm.id}`;
      const r = await p.request.get(url);
      assert.equal(r.status(), 200);
      assert.match(r.headers()["content-type"], /^audio\//);
      assert.equal(r.headers()["cache-control"], "private, no-store");
      const part = await p.request.get(url, { headers: { Range: "bytes=0-1" } });
      assert.equal(part.status(), 206, "byte ranges work (iPhones need them to play audio)");
      assert.match(part.headers()["content-range"], /^bytes 0-1\/\d+$/);
      await ctx.close();

      // The coach can also reply to a check-in with a voice note.
      const cctx = await micBrowser.newContext({ ...devices["iPhone 13"], baseURL: base, permissions: ["microphone"] });
      const cp = await cctx.newPage();
      await login(cp, COACH_EMAIL, "coach-demo-pass-1");
      await cp.goto(`/coach/clients/${profA.id}`);
      await shows(cp.getByLabel("Reply"), "reply box");
      await cp.getByRole("button", { name: "Record a voice note" }).click();
      await shows(cp.getByText(/Recording 0:0/), "recording");
      await cp.waitForTimeout(1800);
      await cp.getByRole("button", { name: "Stop" }).click();
      await shows(cp.getByRole("button", { name: /Play Your voice note/ }), "preview");
      await cp.getByRole("button", { name: "Send reply" }).click();
      await shows(cp.getByText("Reply sent"), "voice reply sent without any text");
      await cctx.close();
    } finally {
      await micBrowser.close();
    }
    const voiceReply = await db.checkInReply.findFirst({ where: { checkIn: { clientId: profA.id }, audioKey: { not: null } } });
    assert.ok(voiceReply && voiceReply.body === "" && voiceReply.audioSeconds >= 1, "voice reply saved");
    assert.equal((await A.request.get(`/api/audio/r_${voiceReply.id}`)).status(), 200, "client can play the voice reply");
    assert.equal((await B.request.get(`/api/audio/r_${voiceReply.id}`)).status(), 404, "client B can't");
    await A.goto(`/app/check-ins/${voiceReply.checkInId}`);
    await shows(A.getByRole("button", { name: /Play voice note/ }), "client sees the voice reply on their check-in");
    assert.equal((await coach.request.get(`/api/audio/m_${voiceId}`)).status(), 200, "coach can play it");
    assert.equal((await B.request.get(`/api/audio/m_${voiceId}`)).status(), 404, "client B can't");
    const anon = await browser.newContext({ baseURL: base });
    assert.equal((await anon.request.get(`/api/audio/m_${voiceId}`)).status(), 404, "logged out can't");
    assert.equal((await anon.request.get(`/api/messages?client=${profA.id}`)).status(), 404);
    await anon.close();
    // Client B only ever gets their own (empty) thread, even when asking for A's.
    for (const u of ["/api/messages", `/api/messages?client=${profA.id}`]) {
      const res = await B.request.get(u);
      const text = await res.text();
      assert.ok(!text.includes(run), `B can't read A's messages via ${u}`);
    }
    await B.goto("/app/messages");
    await shows(B.getByRole("heading", { name: "Message me any time" }), "B's own thread is empty");
    // A message can be deleted by whoever sent it.
    await A.goto("/app/messages");
    await A.getByLabel("Message ABZ").fill(`Oops wrong chat ${run}`);
    await A.getByRole("button", { name: "Send", exact: true }).click();
    await shows(inThread(A, "ABZ", `Oops wrong chat ${run}`), "sent");
    await A.getByRole("button", { name: "Delete this message" }).last().click();
    A.once("dialog", (d) => d.accept());
    await A.getByRole("button", { name: "Tap again to delete this message" }).click();
    await waitFor(async () => (await db.directMessage.count({ where: { body: `Oops wrong chat ${run}` } })) === 0, "message deleted");
    assert.equal(await inThread(A, "ABZ", `Oops wrong chat ${run}`).count(), 0, "gone from the thread");
    assert.equal(await db.directMessage.count({ where: { id: voiceId } }), 1, "other messages kept");
  });

  await step("Isolation: client B cannot see or touch client A's records or photos", async () => {
    const photo = await db.progressPhoto.findFirst({ where: { clientId: profA.id } });
    const ci = await db.checkIn.findFirst({ where: { clientId: profA.id } });
    assert.equal((await B.request.get(`/api/photos/${photo.id}`)).status(), 404, "photo hidden from B");
    const anon = await browser.newContext({ baseURL: base });
    assert.equal((await anon.request.get(`/api/photos/${photo.id}`)).status(), 404, "photo hidden from logged-out");
    await anon.close();
    for (const url of [`/app/check-ins/${ci.id}`, `/app/training/log/${clients.A.planWorkoutId}`]) {
      const r = await B.goto(url);
      // The portal's loading placeholder means the page is already streaming when access is refused,
      // so the status can be 200; what matters is the not-found page and none of A's data.
      assert.ok([200, 404].includes(r.status()), `${url}: ${r.status()}`);
      await B.getByText("or it isn't yours to see").waitFor();
      const html = await B.content();
      assert.ok(!html.includes(`Hit every session ${run}`) && !html.includes("Weekend snacking"), `${url} leaks A's check-in`);
    }
    await B.goto("/coach");
    assert.match(B.url(), /\/app$/, "client bounced from coach area");
    const r = await B.goto(`/coach/clients/${profA.id}`);
    assert.ok(!/coach\/clients/.test(B.url()) || r.status() === 404);
    for (const path of ["/app", "/app/progress", "/app/progress?tab=photos", "/app/progress?tab=lifts", "/app/check-ins", "/app/nutrition", "/app/training"]) {
      await B.goto(path);
      const html = await B.content();
      assert.ok(!html.includes(photo.id), `A's photo id not in ${path}`);
      assert.ok(!html.includes(`Hit every session ${run}`), `A's check-in not in ${path}`);
      assert.ok(!html.includes("10,432") && !html.includes("Walk after dinner") && !html.includes("Test block"), `A's data not in ${path}`);
    }
    // A's own foods are private to A.
    const flapjack = await db.food.findFirst({ where: { ownerClientId: profA.id, source: "CUSTOM" } });
    const bSearch = await (await B.request.get(`/api/food/search?q=${encodeURIComponent("flapjack")}`)).json();
    assert.ok(!bSearch.hits.some((h) => h.ref === `d:${flapjack.id}`), "A's food not in B's search");
    const bScan = await B.request.get("/api/food/barcode/5012345678900");
    assert.equal(bScan.status(), 404, "A's barcode food not found for B");
    // Even a tampered form can't log A's food for B.
    await B.goto("/app/nutrition/add?meal=LUNCH");
    await B.getByLabel("Search foods").fill("banana");
    await B.getByRole("button", { name: "Search" }).click();
    await B.getByRole("button", { name: /^Banana/ }).click();
    await B.locator('input[name="ref"]').evaluate((el, ref) => (el.value = ref), `d:${flapjack.id}`);
    await B.getByRole("button", { name: /^Add to/ }).click();
    await B.getByText("That food couldn't be found").waitFor();
    assert.equal(await db.foodEntry.count({ where: { clientId: profB.id } }), 0, "nothing logged for B");
    const anonFood = await browser.newContext({ baseURL: base });
    assert.equal((await anonFood.request.get("/api/food/search?q=banana")).status(), 404, "food search needs a login");
    await anonFood.close();
    // And B's own data stays B's.
    await B.goto("/app/nutrition");
    await B.getByLabel("Steps").fill("777");
    await B.getByRole("button", { name: /^Save today/ }).click();
    await B.getByText("Log saved").waitFor();
    const aLog = await db.dailyLog.findMany({ where: { clientId: profA.id } });
    assert.ok(aLog.every((l) => l.steps !== 777), "B's write didn't land on A");
    assert.equal((await db.dailyLog.findFirst({ where: { clientId: profB.id } })).steps, 777);
  });

  await step("Isolation: another coach cannot open these clients", async () => {
    const bcrypt = require(path.resolve("node_modules/bcryptjs"));
    const email = `othercoach.${run}@test.coachedbyabz.com`;
    await db.user.create({ data: { email, name: "Other Coach", role: "COACH", passwordHash: await bcrypt.hash("other-coach-pass-1", 10) } });
    const ctx = await phone();
    const p = await ctx.newPage();
    await login(p, email, "other-coach-pass-1");
    await p.waitForLoadState("networkidle");
    assert.ok(!(await p.content()).includes(clients.A.name), "not in other coach's roster");
    // Refused pages show the not-found page. The portal's loading placeholder means the status can be
    // 200 rather than 404 (the page is already streaming), so check what's on the page, not the code.
    for (const [url, secret] of [[`/coach/clients/${profA.id}`, clients.A.name], [`/coach/leads/${leadId}`, clients.C.name]]) {
      const r = await p.goto(url);
      assert.ok([200, 404].includes(r.status()), `${url}: ${r.status()}`);
      await p.getByText("or it isn't yours to see").waitFor();
      assert.ok(!(await p.content()).includes(secret), `${url} leaks to another coach`);
    }
    const otherChat = await (await p.request.get("/api/community")).json();
    assert.equal(otherChat.messages.length, 0, "another coach's community is separate");
    await p.goto("/coach/community");
    assert.ok(!(await p.content()).includes(`Bravo says hi ${run}`), "our community messages not visible to another coach");
    assert.ok(!(await (await p.goto("/coach/leads")).text()).includes(clients.C.name), "not in another coach's leads");
    const photo = await db.progressPhoto.findFirst({ where: { clientId: profA.id } });
    assert.equal((await p.request.get(`/api/photos/${photo.id}`)).status(), 404);
    assert.equal((await coach.request.get(`/api/photos/${photo.id}`)).status(), 200, "own coach can see photo");
    await ctx.close();
  });

  await step("Client B changes their password on the Account page; other devices are logged out", async () => {
    const other = await (await phone()).newPage();
    await login(other, clients.B.email, clients.B.password);
    await B.goto("/app");
    await B.getByRole("button", { name: "Menu" }).click();
    await B.getByRole("dialog", { name: "Menu" }).getByRole("link", { name: /^Account/ }).click();
    await B.waitForURL(/\/app\/account/);
    await B.getByLabel("Current password").fill("not-my-password");
    await B.getByLabel("New password", { exact: true }).fill("bravo-new-password-456");
    await B.getByLabel("Confirm new password").fill("bravo-new-password-456");
    await B.getByRole("button", { name: "Change password" }).click();
    await B.getByText("Your current password isn't right.").waitFor();
    await B.getByLabel("Current password").fill(clients.B.password);
    await B.getByRole("button", { name: "Change password" }).click();
    await B.getByText("Password changed.").waitFor();
    clients.B.password = "bravo-new-password-456";
    await other.goto("/app");
    assert.match(other.url(), /\/login/, "other device logged out");
    await login(other, clients.B.email, clients.B.password);
    assert.match(other.url(), /\/app/, "new password works");
    await B.goto("/app");
    assert.match(B.url(), /\/app$/, "this device stays logged in");
    await other.context().close();
  });

  await step("Clients download their own data; the coach can download a client's; nobody else can", async () => {
    const b = await unzip(await B.request.get("/api/export/me"));
    assert.equal(b.json.account.email, clients.B.email);
    assert.ok(b.text("daily-log.csv").includes(",777"), "B's steps in the spreadsheet");
    assert.ok(!JSON.stringify(b.json).includes(clients.A.email), "nothing of A's in B's export");
    assert.ok(b.json.community.messages.some((m) => m.message === `Bravo says hi ${run}`), "B's community messages in B's export");
    const a = await unzip(await A.request.get("/api/export/me"));
    assert.ok(a.json.checkIns.some((c) => c.wins.includes(run)), "A's check-in included");
    assert.ok(a.json.checkIns[0].replies.some((r) => r.message.includes("Great week")), "coach reply included");
    const photoFile = Object.keys(a.files).find((f) => f.startsWith("photos/"));
    assert.ok(photoFile && a.files[photoFile].length > 0, "progress photo included");
    assert.ok(a.text("workouts.csv").includes("Bench Press"), "workouts spreadsheet");
    assert.ok(a.text("food-diary.csv").includes("Banana") && a.json.myFoods.some((f) => f.name.startsWith("Homemade flapjack")), "food diary and own foods included");
    for (const pg of [B, A]) assert.equal((await pg.request.get(`/api/export/client/${profA.id}`)).status(), 404, "clients can't use the coach export");
    const anon = await browser.newContext({ baseURL: base });
    assert.equal((await anon.request.get("/api/export/me")).status(), 404);
    assert.equal((await anon.request.get(`/api/export/client/${profA.id}`)).status(), 404);
    await anon.close();
    const c = await unzip(await coach.request.get(`/api/export/client/${profA.id}`));
    assert.equal(c.json.account.email, clients.A.email);
    // Private messages and voice notes are part of the client's data.
    assert.ok(a.json.messagesWithCoach.some((m) => m.from === "Coach" && m.message === `Great session today ${run}`), "messages included");
    const voice = a.json.messagesWithCoach.find((m) => m.voiceNote);
    assert.ok(voice && a.files[voice.voiceNote]?.length > 0, "voice note file included");
    assert.ok(!JSON.stringify(b.json).includes(`Great session today ${run}`), "nothing of A's messages in B's export");
  });

  await step("Forgot password emails a working reset link, without revealing who has an account", async () => {
    const p = await (await phone()).newPage();
    await p.goto("/login");
    await p.getByRole("link", { name: "Forgot your password?" }).click();
    await p.waitForURL(/\/forgot/);
    await p.getByLabel("Email").fill(`nobody.${run}@test.coachedbyabz.com`);
    await p.getByRole("button", { name: "Send reset link" }).click();
    await p.getByText("If nobody.").waitFor();
    assert.equal(mailsTo(`nobody.${run}@test.coachedbyabz.com`).length, 0, "no email for unknown address");
    await p.goto("/forgot");
    await p.getByLabel("Email").fill(clients.A.email);
    await p.getByRole("button", { name: "Send reset link" }).click();
    await p.getByText(`If ${clients.A.email} has an account`).waitFor();
    const mail = mailsTo(clients.A.email).at(-1);
    assert.equal(mail.subject, "Reset your Coached by ABZ password");
    await p.goto(linkIn(mail).replace(/^https?:\/\/[^/]+/, base));
    await p.getByLabel("New password", { exact: true }).fill("alpha-reset-password-789");
    await p.getByLabel("Confirm password").fill("alpha-reset-password-789");
    await p.getByRole("button", { name: "Save password" }).click();
    await p.waitForURL(/\/app/);
    clients.A.password = "alpha-reset-password-789";
    await A.goto("/app");
    assert.match(A.url(), /\/login/, "old sessions ended after reset");
    clients.A.page2 = p;
  });

  await step("Two-step login: coach turns it on; login needs the code; backup codes, reset and turning off all work", async () => {
    // Our own small TOTP (RFC 6238), independent of the app's, to make the codes an authenticator app would show.
    const b32 = (str) => {
      let bits = 0, val = 0;
      const out = [];
      for (const ch of str.replace(/\s/g, "").toUpperCase()) {
        val = (val << 5) | "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567".indexOf(ch);
        bits += 5;
        if (bits >= 8) { out.push((val >>> (bits - 8)) & 255); bits -= 8; }
      }
      return Buffer.from(out);
    };
    const totp = (secret, t = Date.now()) => {
      const msg = Buffer.alloc(8);
      msg.writeBigUInt64BE(BigInt(Math.floor(t / 30000)));
      const h = require("node:crypto").createHmac("sha1", b32(secret)).update(msg).digest();
      return String((h.readUInt32BE(h[19] & 15) & 0x7fffffff) % 1e6).padStart(6, "0");
    };
    const bcrypt = require(path.resolve("node_modules/bcryptjs"));
    const email = `twostep.${run}@test.coachedbyabz.com`;
    let password = "two-step-coach-pass-1";
    await db.user.create({ data: { email, name: "Twostep Coach", role: "COACH", passwordHash: await bcrypt.hash(password, 10) } });
    const ctx = await phone();
    const p = await ctx.newPage();
    const other = await (await phone()).newPage();
    await login(p, email, password);
    await login(other, email, password); // a second device, which should be signed out once it's on
    const closeOther = () => other.context().close();
    const enterPassword = async () => {
      await p.goto("/login");
      await p.getByLabel("Email").fill(email);
      await p.getByLabel("Password").fill(password);
      await p.getByRole("button", { name: "Log in" }).click();
      await p.waitForURL(/\/login\/verify/);
    };
    const enterCode = async (code) => {
      await p.getByLabel(/6-digit code|Backup code/).fill(code);
      await p.getByRole("button", { name: "Log in" }).click();
    };
    const logout = async () => {
      await ctx.clearCookies();
    };

    // Turn it on from Settings.
    await p.goto("/coach/settings#two-step");
    await p.getByRole("button", { name: "Set up two-step login" }).click();
    const key = (await p.getByLabel(/setup key into the app/).inputValue()).replace(/\s/g, "");
    assert.match(key, /^[A-Z2-7]{32}$/, "setup key shown for typing in");
    assert.match(await p.getByRole("link", { name: "Add to authenticator app" }).getAttribute("href"), /^otpauth:\/\/totp\/.+secret=[A-Z2-7]{32}&issuer=Coached%20by%20ABZ/);
    assert.match(await p.getByRole("img", { name: /QR code/ }).getAttribute("src"), /^data:image\/svg\+xml/);
    await p.getByLabel("6-digit code").fill(totp(key) === "000000" ? "111111" : "000000");
    await p.getByRole("button", { name: "Turn on two-step login" }).click();
    await shows(p.getByText("That code didn't match."), "wrong code refused");
    assert.equal(await p.getByLabel("6-digit code").getAttribute("aria-invalid"), "true", "the box is marked wrong");
    await assert.doesNotReject(p.getByLabel("6-digit code").and(p.locator(":focus")).waitFor({ timeout: 3000 }), "focus goes back to the code box");
    assert.match(await p.getByLabel("6-digit code").getAttribute("aria-describedby"), /err/, "and linked to the message under it");
    assert.equal((await db.user.findUnique({ where: { email } })).totpEnabledAt, null, "not on yet");
    await p.getByLabel("6-digit code").fill(totp(key));
    await p.getByRole("button", { name: "Turn on two-step login" }).click();
    const codesList = p.getByRole("list", { name: "Backup codes" });
    await shows(codesList, "backup codes shown");
    const backup = (await codesList.getByRole("listitem").allInnerTexts()).map((c) => c.trim());
    assert.equal(backup.length, 8);
    await p.getByRole("button", { name: "I've saved them" }).click();
    await shows(p.getByText("8 backup codes left"), "shows it's on");
    const u = await db.user.findUnique({ where: { email } });
    assert.ok(u.totpEnabledAt && u.totpSecret === key);
    assert.ok(!u.totpBackupCodes.some((h) => backup.some((c) => h.includes(c.replace("-", "")))), "backup codes stored hashed");
    await other.goto("/coach");
    assert.match(other.url(), /\/login/, "other devices signed out");
    await closeOther();

    // Logging in now needs the code.
    await logout();
    await p.goto("/login/verify");
    assert.match(p.url(), /\/login$/, "the code page needs the password first");
    await enterPassword();
    await p.goto("/coach");
    assert.match(p.url(), /\/login/, "the password alone doesn't log you in");
    await p.goto("/login/verify");
    await enterCode("000002");
    await shows(p.getByText(/That code didn't work.*4 tries left/), "wrong code: tries left shown");
    const used = totp(key, Date.now() + 30000); // the next code (apps run a little ahead or behind)
    await enterCode(used);
    await p.waitForURL(/\/coach$/);

    // The same code can't be used twice.
    await logout();
    await enterPassword();
    await enterCode(used);
    await shows(p.getByText(/That code didn't work/), "a used code is refused");

    // Too many wrong codes ends the attempt.
    for (const left of ["3 tries", "2 tries", "1 try"]) {
      await enterCode("000001");
      await shows(p.getByText(`${left} left`), `${left} left`);
    }
    await enterCode("000001");
    await p.waitForURL(/\/login\?code=locked/);
    await shows(p.getByText(/Too many wrong codes\. Log in again with your password/), "locked after 5 tries, and told why");
    await p.goto("/login/verify");
    assert.match(p.url(), /\/login$/, "has to start again");

    // Lost phone: a backup code works once.
    await enterPassword();
    await p.getByRole("link", { name: "Lost your phone? Use a backup code" }).click();
    await p.waitForURL(/backup=1/);
    await shows(p.getByLabel("Backup code"), "backup code box"); // not the 6-digit box of the page before
    await enterCode(backup[0].toUpperCase());
    await p.waitForURL(/\/coach\/settings\?backup=used/);
    await shows(p.getByText("You logged in with a backup code."), "told a backup code was used");
    await shows(p.getByText("7 backup codes left"));
    await logout();
    await enterPassword();
    await p.goto("/login/verify?backup=1");
    await enterCode(backup[0]);
    await shows(p.getByText(/That code didn't work/), "a backup code only works once");
    await enterCode(backup[1]);
    await p.waitForURL(/\/coach\/settings/);

    // A password reset still needs the code.
    await logout();
    await p.goto("/forgot");
    await p.getByLabel("Email").fill(email);
    await p.getByRole("button", { name: "Send reset link" }).click();
    await p.getByText(`If ${email} has an account`).waitFor();
    await p.goto(linkIn(mailsTo(email).at(-1)).replace(/^https?:\/\/[^/]+/, base));
    password = "two-step-reset-pass-2";
    await p.getByLabel("New password", { exact: true }).fill(password);
    await p.getByLabel("Confirm password").fill(password);
    await p.getByRole("button", { name: "Save password" }).click();
    await p.waitForURL(/\/login\/verify/);
    await p.goto("/coach");
    assert.match(p.url(), /\/login/, "reset alone doesn't log you in");
    await p.goto("/login/verify?backup=1"); // the code step the reset started is still waiting
    await enterCode(backup[2]);
    await p.waitForURL(/\/coach/);

    // New backup codes replace the old ones.
    await p.goto("/coach/settings#two-step");
    await p.getByText("New backup codes", { exact: true }).click();
    await p.getByLabel("Code", { exact: true }).fill(backup[3]);
    await p.getByRole("button", { name: "Get new backup codes" }).click();
    await shows(codesList, "new backup codes shown");
    const fresh = (await codesList.getByRole("listitem").allInnerTexts()).map((c) => c.trim());
    assert.equal(fresh.length, 8);
    assert.ok(!fresh.includes(backup[4]));
    await p.getByRole("button", { name: "I've saved them" }).click();
    await shows(p.getByText("8 backup codes left"));

    // Turning it off needs the password; then the password alone works again.
    await p.getByText("Turn off two-step login", { exact: true }).click();
    await p.getByLabel("Your password").fill("not-my-password");
    await p.getByRole("button", { name: "Turn off" }).click();
    await shows(p.getByText("That password isn't right."));
    await p.getByLabel("Your password").fill(password);
    await p.getByRole("button", { name: "Turn off" }).click();
    await shows(p.getByRole("button", { name: "Set up two-step login" }), "off again");
    await logout();
    await login(p, email, password);
    assert.match(p.url(), /\/coach/);
    await ctx.close();
  });

  await step("Website visitor counts: pages and where visits came from, no cookies; bots, repeats and junk don't count", async () => {
    const today = new Intl.DateTimeFormat("en-CA", { timeZone: process.env.APP_TIMEZONE || "Europe/London" }).format(new Date());
    const views = async (p) => (await db.pageStat.findUnique({ where: { day_path: { day: today, path: p } } }))?.views ?? 0;
    const until = async (fn, msg) => {
      for (let i = 0; i < 40; i++) {
        if (await fn()) return;
        await new Promise((r) => setTimeout(r, 150));
      }
      assert.fail(msg);
    };
    const n = Math.floor(Math.random() * 200) + 20;
    const before = { home: await views("/"), coaching: await views("/coaching"), apply: await views("/apply"), insta: await views("@instagram"), direct: await views("@direct") };
    // A visitor on an iPhone, arriving from Instagram. Each test visitor gets its own address, as real ones do.
    const ctx = await browser.newContext({ ...devices["iPhone 13"], baseURL: base, extraHTTPHeaders: { "x-forwarded-for": `10.77.${n}.1` } });
    const p = await ctx.newPage();
    await p.goto("/", { referer: "https://l.instagram.com/" });
    await until(async () => (await views("/")) === before.home + 1, "home page view counted");
    await until(async () => (await views("@instagram")) === before.insta + 1, "visit from Instagram counted");
    // Moving around the site counts the page, but isn't a new visit.
    await p.getByRole("contentinfo").getByRole("link", { name: "Coaching", exact: true }).click();
    await p.waitForURL(/\/coaching$/);
    await until(async () => (await views("/coaching")) === before.coaching + 1, "next page counted");
    await p.waitForTimeout(500);
    assert.equal(await views("@instagram"), before.insta + 1, "still one visit");
    assert.equal(await views("@direct"), before.direct, "no extra visit");
    // Reloading doesn't count again.
    await p.goto("/");
    await p.waitForTimeout(700);
    assert.equal(await views("/"), before.home + 1, "a reload isn't another view");
    assert.deepEqual(await ctx.cookies(), [], "no cookies on the public website");
    await ctx.close();
    // Bots don't count (this browser says it's HeadlessChrome), and neither do pages that aren't on the site.
    const bot = await browser.newContext({ baseURL: base, extraHTTPHeaders: { "x-forwarded-for": `10.78.${n}.1` } });
    const bp = await bot.newPage();
    await bp.goto("/apply");
    await bp.waitForTimeout(700);
    assert.equal(await views("/apply"), before.apply, "bots aren't counted");
    const ua = devices["iPhone 13"].userAgent;
    for (const data of [JSON.stringify({ p: "/wp-admin" }), JSON.stringify({ p: "/coach" }), "not json", JSON.stringify({ p: "/".repeat(500) })]) {
      const r = await bp.request.post("/api/stats", { data, headers: { "user-agent": ua, "content-type": "text/plain", "x-forwarded-for": `10.79.${n}.1` } });
      assert.equal(r.status(), 204);
    }
    assert.equal(await db.pageStat.count({ where: { path: { in: ["/wp-admin", "/coach"] } } }), 0, "junk not stored");
    await bot.close();
    // The coach sees it.
    await coach.goto("/coach/stats");
    await shows(coach.getByRole("heading", { name: "Visitors" }));
    await shows(coach.getByText("Instagram", { exact: true }), "Instagram listed as a source");
    await shows(coach.getByText(/^Busiest day: /), "chart summary");
    await coach.getByRole("group", { name: /Chart of views per day/ }).focus();
    await coach.keyboard.press("End");
    await shows(coach.getByRole("status").filter({ hasText: /: \d[\d,]* views?$/ }), "the keyboard reads a day aloud");
    await coach.getByText("Show as a table").click();
    await shows(coach.getByRole("table").getByRole("row").nth(1), "a table of the numbers");
  });

  await step("Check-in review: start photo next to the latest, weight numbers, weight at every check-in, move between check-ins", async () => {
    const sam = await db.clientProfile.findFirst({ where: { user: { email: "sam@demo.coachedbyabz.com" } } });
    const cis = await db.checkIn.findMany({ where: { clientId: sam.id }, orderBy: { createdAt: "asc" } });
    assert.ok(cis.length >= 3 && cis.every((c) => c.bodyWeightKg != null), "demo client has weighed check-ins");
    const n = cis.length;
    const fmt = (v) => v.toLocaleString("en-GB", { maximumFractionDigits: 1 });
    const signed = (v) => (Math.abs(v) < 0.05 ? "±0" : `${v > 0 ? "+" : "−"}${fmt(Math.abs(v))}`);
    const base = `/coach/clients/${sam.id}?view=overview&checkin=`;
    const ctx = await phone();
    const c = await ctx.newPage();
    await login(c, COACH_EMAIL, "coach-demo-pass-1");
    await c.goto(base + cis[n - 1].id);
    const h = c.getByRole("heading", { level: 2, name: new RegExp(`^Check-in ${n} of ${n}, Week \\d+`) });
    await h.waitFor();
    // The numbers: this check-in's weight and the change since the one before.
    const tile = (label) => c.locator("dl > div").filter({ has: c.locator("dt", { hasText: label }) }).locator("dd").first();
    assert.equal((await tile("Weight").innerText()).replace(/\s+/g, ""), `${fmt(cis[n - 1].bodyWeightKg)}kg`);
    const diff = Math.round((cis[n - 1].bodyWeightKg - cis[n - 2].bodyWeightKg) * 10) / 10;
    assert.equal((await tile("Vs last check-in").innerText()).replace(/\s+/g, ""), `${signed(diff)}kg`);
    // Every check-in is listed under the chart; this one is marked as the current one.
    const list = c.getByRole("list", { name: "Weight at each check-in" });
    assert.ok((await list.getByRole("listitem").count()) >= n, "every check-in listed");
    const cur = list.locator("[aria-current]");
    assert.match(await cur.innerText(), new RegExp(`Check-in ${n}\\s+${fmt(cis[n - 1].bodyWeightKg).replace(".", "\\.")} kg`));
    assert.equal(await c.getByRole("link", { name: "Next check-in" }).count(), 0, "no next on the newest");
    // The arrows and the list move between check-ins.
    await c.getByRole("link", { name: "Previous check-in" }).click();
    await c.waitForURL(new RegExp(`checkin=${cis[n - 2].id}`));
    await c.getByRole("heading", { level: 2, name: new RegExp(`^Check-in ${n - 1} of ${n},`) }).waitFor();
    await c.getByRole("link", { name: "Next check-in" }).waitFor();
    await list.getByRole("link", { name: /^Check-in 1\b/ }).click();
    await c.waitForURL(new RegExp(`checkin=${cis[0].id}`));
    await c.getByRole("heading", { level: 2, name: new RegExp(`^Check-in 1 of ${n},`) }).waitFor();
    assert.equal(await c.getByRole("link", { name: "Previous check-in" }).count(), 0, "no previous on the first");
    // A client with one progress photo: it shows as the start, with room for the next one.
    await c.goto(`/coach/clients/${profA.id}`);
    await c.getByRole("heading", { name: "Progress photos" }).waitFor();
    await shows(c.getByRole("img", { name: /^Front photo, start, / }), "start photo");
    await shows(c.getByText("No newer front photo yet"), "space for the next photo");
    await ctx.close();
  });

  await step("Steps from an iPhone Shortcut: private link saves today's steps; old and stopped links stop working", async () => {
    const userB = await db.user.findUnique({ where: { email: clients.B.email } });
    const today = new Intl.DateTimeFormat("en-CA", { timeZone: userB.timezone }).format(new Date());
    const stepsB = async () => (await db.dailyLog.findUnique({ where: { clientId_day: { clientId: profB.id, day: today } } }))?.steps ?? null;
    await db.dailyLog.updateMany({ where: { clientId: profB.id, day: today }, data: { steps: null } });
    await B.goto("/app/account#steps");
    await B.getByRole("button", { name: "Set it up" }).click();
    const link = B.getByLabel("Your private link");
    await shows(link, "private link shown");
    const url = (await link.inputValue()).trim();
    assert.match(url, /\/api\/steps\/[A-Za-z0-9_-]{40,}$/);
    const path1 = url.replace(/^https?:\/\/[^/]+/, "");
    assert.equal((await db.clientProfile.findUnique({ where: { id: profB.id } })).stepsTokenHash.length, 64, "only a hash is stored");
    await shows(B.getByText("Find Health Samples"), "setup steps shown");
    const anon = await browser.newContext({ baseURL: base });
    const post = (p, opts) => anon.request.post(p, opts);
    // The way the Shortcut sends it: a form field called steps.
    let r = await post(path1, { form: { steps: "8,421" } });
    assert.equal(r.status(), 200);
    assert.equal(await r.text(), "Saved 8,421 steps for today.");
    assert.equal(await stepsB(), 8421);
    // A lower number later (or a re-run) never lowers it; a higher one replaces it.
    r = await post(path1, { form: { steps: "5000" } });
    assert.match(await r.text(), /already have 8,421 steps for today/);
    assert.equal(await stepsB(), 8421);
    r = await post(path1, { data: { steps: 9100 } }); // JSON works too
    assert.equal(await r.text(), "Saved 9,100 steps for today.");
    r = await post(path1, { data: "9302.0", headers: { "content-type": "text/plain" } }); // and a plain number
    assert.equal(await stepsB(), 9302);
    r = await post(path1, { form: { steps: "lots" } });
    assert.equal(r.status(), 400, "nonsense refused");
    r = await post(path1, { form: { steps: "6000", day: "yesterday" } });
    assert.match(await r.text(), /^Saved 6,000 steps for /, "an after-midnight run can save yesterday");
    assert.equal(await stepsB(), 9302, "today untouched");
    assert.equal((await anon.request.get(path1)).status(), 405, "only the Shortcut's POST does anything");
    // Account shows it's on, with today's number.
    await B.getByRole("button", { name: "Done" }).click();
    await shows(B.getByText("9,302"), "today's steps shown in Account");
    // A new link replaces the old one; Stop turns it off.
    B.once("dialog", (d) => d.accept());
    await B.getByRole("button", { name: "Get a new link" }).click();
    await shows(link);
    const path2 = (await link.inputValue()).trim().replace(/^https?:\/\/[^/]+/, "");
    assert.notEqual(path2, path1);
    assert.equal((await post(path1, { form: { steps: "9999" } })).status(), 404, "old link stops working");
    assert.equal((await post(path2, { form: { steps: "9400" } })).status(), 200);
    await B.getByRole("button", { name: "Done" }).click();
    B.once("dialog", (d) => d.accept());
    await B.getByRole("button", { name: "Stop" }).click();
    await shows(B.getByRole("button", { name: "Set it up" }), "turned off");
    assert.equal((await post(path2, { form: { steps: "9999" } })).status(), 404, "stopped link doesn't work");
    assert.equal(await stepsB(), 9400);
    assert.equal((await post("/api/steps/not-a-real-token", { form: { steps: "100" } })).status(), 404);
    await anon.close();
  });

  await step("Steps Shortcut button: coach adds the shared Shortcut; clients get Add the Shortcut, with their link copied", async () => {
    const ctx = await phone();
    const c = await ctx.newPage();
    await login(c, COACH_EMAIL, "coach-demo-pass-1");
    await c.goto("/coach/settings#steps-shortcut");
    const card = c.locator("#steps-shortcut");
    const box = card.getByLabel("Shortcut iCloud link");
    await box.fill("https://example.com/not-a-shortcut");
    await card.getByRole("button", { name: "Save" }).click();
    await shows(card.getByText(/^That isn't a Shortcut link/), "wrong link refused");
    const sid = "0123456789abcdef0123456789abcdef";
    await box.fill(`https://icloud.com/shortcuts/${sid.toUpperCase()}/`);
    await card.getByRole("button", { name: "Save" }).click();
    await shows(card.getByText(/^Saved\. Clients now see an Add the Shortcut button/), "saved");
    const want = `https://www.icloud.com/shortcuts/${sid}`;
    assert.equal((await db.siteSetting.findUnique({ where: { key: "stepsShortcutUrl" } }))?.value, want, "stored tidied");
    // The client: one button to add it, the build-it-yourself steps folded away, the link copied on tap.
    await B.context().grantPermissions(["clipboard-read", "clipboard-write"], { origin: base });
    await B.goto("/app/account#steps");
    await B.getByRole("button", { name: "Set it up" }).click();
    const link = (await B.getByLabel("Your private link").inputValue()).trim();
    const add = B.getByRole("link", { name: "Add the Shortcut" });
    assert.equal(await add.getAttribute("href"), want);
    assert.equal(await add.getAttribute("target"), "_blank");
    await shows(B.getByText("Or build it yourself"), "manual steps still there, folded");
    await B.context().route("https://www.icloud.com/**", (r) => r.fulfill({ body: "Shortcuts" })); // stay offline
    const [popup] = await Promise.all([B.context().waitForEvent("page").catch(() => null), add.click()]);
    await popup?.close();
    await B.context().unroute("https://www.icloud.com/**");
    await shows(B.getByText("Copied. Paste it when your iPhone asks for your link."), "link copied on tap");
    assert.equal(await B.evaluate(() => navigator.clipboard.readText()), link, "the private link is on the clipboard");
    await B.getByRole("button", { name: "Done" }).click();
    B.once("dialog", (d) => d.accept());
    await B.getByRole("button", { name: "Stop" }).click();
    await shows(B.getByRole("button", { name: "Set it up" }), "turned off again");
    // Clearing the box takes the button away.
    await box.fill("");
    await card.getByRole("button", { name: "Save" }).click();
    await shows(card.getByText(/^Removed\./), "removed");
    assert.equal(await db.siteSetting.count({ where: { key: "stepsShortcutUrl" } }), 0);
    await ctx.close();
  });

  await step("Check-in reminder is emailed the day before it's due, only once", async () => {
    const tz = "Europe/London";
    const T = new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(new Date());
    const addDays = (d, n) => { const x = new Date(d + "T00:00:00Z"); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
    const tomorrowWd = new Date(addDays(T, 1) + "T00:00:00Z").getUTCDay();
    await db.user.update({ where: { email: clients.B.email }, data: { timezone: tz } });
    await db.clientProfile.update({ where: { id: profB.id }, data: { checkInFrequency: "WEEKLY", checkInWeekday: tomorrowWd, startDay: addDays(T, -30), lastReminderDueDay: null } });
    // Last week's check-in was done, so the next one is due tomorrow.
    await db.checkIn.create({ data: { clientId: profB.id, type: "WEEKLY", day: addDays(T, -6), sleepQuality: 3, energy: 3, trainingRating: 3, nutritionRating: 3 } });
    // Applications that never became clients are deleted after 12 months; others are kept.
    const coachId = (await db.user.findUnique({ where: { email: COACH_EMAIL } })).id;
    const leadBase = { coachId, goal: "fat", experience: "beginner", daysPerWeek: 3, trainsAt: "gym", about: "x".repeat(12), health: {}, consentAt: new Date() };
    const old = await db.lead.create({ data: { ...leadBase, name: "Old", email: `old.${run}@test.coachedbyabz.com`, createdAt: new Date(Date.now() - 400 * 86400000) } });
    const recent = await db.lead.create({ data: { ...leadBase, name: "Recent", email: `recent.${run}@test.coachedbyabz.com`, createdAt: new Date(Date.now() - 300 * 86400000) } });
    await db.lead.update({ where: { id: leadId }, data: { createdAt: new Date(Date.now() - 400 * 86400000) } });
    const runReminders = () =>
      execFileSync("npx", ["tsx", "--conditions=react-server", "scripts/run-reminders.ts"], { env: { ...process.env, APP_URL: base, REMINDER_NOW: `${T}T12:00:00Z` }, encoding: "utf8" });
    runReminders();
    let reminders = mailsTo(clients.B.email).filter((m) => m.subject === "Your check-in is due tomorrow");
    assert.equal(reminders.length, 1, "one reminder sent");
    assert.ok(linkIn(reminders[0]).endsWith("/app/check-ins/new"));
    runReminders();
    reminders = mailsTo(clients.B.email).filter((m) => m.subject === "Your check-in is due tomorrow");
    assert.equal(reminders.length, 1, "not sent twice");
    assert.equal(await db.lead.count({ where: { id: old.id } }), 0, "year-old application deleted");
    assert.equal(await db.lead.count({ where: { id: recent.id } }), 1, "recent application kept");
    assert.equal(await db.lead.count({ where: { id: leadId } }), 1, "application of a client kept");
  });

  await step("Phone reminders at 8pm, Monday summary and waiting applications: each sent once, and switchable", async () => {
    const tz = "Europe/London";
    const T = new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(new Date());
    const addDays = (d, n) => { const x = new Date(d + "T00:00:00Z"); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
    const at = (day, hhmm) => new Date(new Date(`${day}T${hhmm}:00Z`).getTime() - (new Date(`${day}T12:00:00Z`).toLocaleString("en-GB", { timeZone: tz, hour: "numeric", hour12: false }) - 12) * 3600_000).toISOString();
    // The email log is shared by every run and the demo coach's address never changes, so only count new ones.
    const coachMailsBefore = mailsTo(COACH_EMAIL).length;
    const newCoachMails = () => mailsTo(COACH_EMAIL).slice(coachMailsBefore);
    const jobs = (now) =>
      execFileSync("npx", ["tsx", "--conditions=react-server", "scripts/run-reminders.ts"], { env: { ...process.env, APP_URL: base, REMINDER_NOW: now }, encoding: "utf8" });
    const userB = await db.user.findUnique({ where: { email: clients.B.email } });
    const coachUser = await db.user.findUnique({ where: { email: COACH_EMAIL } });
    await db.dailyLog.deleteMany({ where: { clientId: profB.id, day: T } });
    await db.foodEntry.deleteMany({ where: { clientId: profB.id, day: T } });
    await db.pushSubscription.create({ data: { userId: userB.id, endpoint: `https://push.example.test/reminders-${run}`, p256dh: "B".repeat(87), auth: "A".repeat(22) } });
    // One reminder goes to each of their devices, so count distinct reminders (by tag), not deliveries.
    const evening = () => [...new Map(pushesTo(userB.id).filter((m) => /^Log today's/.test(m.title)).map((m) => [m.tag, m])).values()];

    // Not before 8pm; at 8:30pm once; not again the same evening.
    jobs(at(T, "19:30"));
    assert.equal(evening().length, 0, "nothing before 8pm");
    jobs(at(T, "20:30"));
    assert.equal(evening().length, 1, "8pm reminder sent");
    assert.match(evening()[0].title, /steps/);
    assert.equal(evening()[0].url, "/app");
    jobs(at(T, "21:30"));
    assert.equal(evening().length, 1, "only once an evening");

    // Switched off in Account: no reminder the next evening.
    await B.goto("/app/account");
    const sw = B.getByRole("switch", { name: "Evening reminder" });
    await sw.waitFor();
    assert.equal(await sw.getAttribute("aria-checked"), "true");
    await sw.click();
    await B.waitForFunction(() => document.querySelector('[role=switch][aria-labelledby="rem-evening"]')?.getAttribute("aria-checked") === "false");
    for (let i = 0; i < 20 && (await db.clientProfile.findUnique({ where: { id: profB.id } })).remindEvening; i++) await B.waitForTimeout(150);
    assert.equal((await db.clientProfile.findUnique({ where: { id: profB.id } })).remindEvening, false, "switch saved");
    await B.reload();
    assert.equal(await B.getByRole("switch", { name: "Evening reminder" }).getAttribute("aria-checked"), "false", "stays off");
    jobs(at(addDays(T, 1), "20:30"));
    assert.equal(evening().length, 1, "no reminder once switched off");

    // Monday summary: once, from 8am, to the coach by email and phone.
    const monday = addDays(T, ((8 - new Date(T + "T00:00:00Z").getUTCDay()) % 7) || 7);
    await db.user.update({ where: { id: coachUser.id }, data: { lastSummaryDay: null, timezone: tz } });
    await db.pushSubscription.create({ data: { userId: coachUser.id, endpoint: `https://push.example.test/coach-summary-${run}`, p256dh: "B".repeat(87), auth: "A".repeat(22) } });
    const summaries = () => newCoachMails().filter((m) => m.subject === "Your Monday summary");
    jobs(at(monday, "07:30"));
    assert.equal(summaries().length, 0, "not before 8am");
    jobs(at(monday, "09:10"));
    assert.equal(summaries().length, 1, "Monday summary emailed");
    assert.match(summaries()[0].text, /Here's your week at a glance/);
    assert.ok(linkIn(summaries()[0]).endsWith("/coach"));
    assert.equal(new Set(pushesTo(coachUser.id).filter((m) => m.title === "Your Monday summary").map((m) => m.tag)).size, 1, "and a phone notification");
    jobs(at(monday, "11:10"));
    assert.equal(summaries().length, 1, "only once");

    // An application nobody has answered for 2 days: the coach is reminded once.
    const leadBase = { coachId: coachUser.id, goal: "fat", experience: "beginner", daysPerWeek: 3, trainsAt: "gym", about: "x".repeat(12), health: {}, consentAt: new Date() };
    const waiting = await db.lead.create({ data: { ...leadBase, name: `Waiting ${run}`, email: `waiting.${run}@test.coachedbyabz.com`, createdAt: new Date(Date.now() - 3 * 86400000) } });
    const fresh = await db.lead.create({ data: { ...leadBase, name: `Fresh ${run}`, email: `fresh.${run}@test.coachedbyabz.com` } });
    const leadMails = () => mailsTo(COACH_EMAIL).filter((m) => m.text.includes(`Waiting ${run}`));
    jobs(at(T, "03:00"));
    assert.equal(leadMails().length, 0, "not at night");
    jobs(new Date().toISOString().slice(0, 11) + "13:00:00Z");
    assert.equal(leadMails().length, 1, "coach reminded about the waiting application");
    assert.ok(!leadMails()[0].text.includes(`Fresh ${run}`), "not about one that just came in");
    assert.ok((await db.lead.findUnique({ where: { id: waiting.id } })).remindedAt, "marked as reminded");
    assert.equal((await db.lead.findUnique({ where: { id: fresh.id } })).remindedAt, null);
    jobs(new Date().toISOString().slice(0, 11) + "15:00:00Z");
    assert.equal(leadMails().length, 1, "only once");
  });

  await step("Coach deletes client A permanently: records, photos and logins all gone", async () => {
    const photo = await db.progressPhoto.findFirst({ where: { clientId: profA.id } });
    const photoPath = path.join(storageRoot, photo.storageKey);
    assert.ok(fs.existsSync(photoPath), "photo stored before delete");
    const voiceMsg = await db.directMessage.findFirst({ where: { clientId: profA.id, audioKey: { not: null } } });
    const voicePath = path.join(storageRoot, voiceMsg.audioKey);
    assert.ok(fs.existsSync(voicePath), "voice note stored before delete");
    await coach.goto(`/coach/clients/${profA.id}?view=profile`);
    await coach.getByLabel("Type DELETE to confirm").fill("delete");
    await coach.getByRole("button", { name: `Delete ${clients.A.name} permanently` }).click();
    await coach.getByText("Type DELETE in capitals to confirm.").waitFor();
    assert.ok(await db.clientProfile.findUnique({ where: { id: profA.id } }), "nothing deleted without confirmation");
    await coach.getByLabel("Type DELETE to confirm").fill("DELETE");
    await coach.getByRole("button", { name: `Delete ${clients.A.name} permanently` }).click();
    await coach.waitForURL(/\/coach\?deleted=/);
    await coach.getByText(`${clients.A.name} and all their data have been permanently deleted.`).waitFor();
    assert.equal(await db.user.findUnique({ where: { email: clients.A.email } }), null, "account gone");
    assert.equal(await db.clientProfile.findUnique({ where: { id: profA.id } }), null, "profile gone");
    assert.equal(await db.checkIn.count({ where: { clientId: profA.id } }), 0, "check-ins gone");
    assert.equal(await db.progressPhoto.count({ where: { clientId: profA.id } }), 0, "photo records gone");
    assert.equal(await db.foodEntry.count({ where: { clientId: profA.id } }), 0, "food diary gone");
    assert.equal(await db.food.count({ where: { ownerClientId: profA.id } }), 0, "their own foods gone");
    assert.ok(!fs.existsSync(photoPath), "photo file removed from storage");
    assert.ok(!fs.existsSync(voicePath), "voice note removed from storage");
    assert.equal(await db.directMessage.count({ where: { clientId: profA.id } }), 0, "messages gone");
    await clients.A.page2.goto("/app");
    assert.match(clients.A.page2.url(), /\/login/, "their login no longer works");
    assert.equal((await coach.request.get(`/api/export/client/${profA.id}`)).status(), 404);
    assert.equal((await coach.request.get(`/api/photos/${photo.id}`)).status(), 404);
  });
} finally {
  // Clean up test accounts so runs don't pile up.
  const emails = { contains: `${run}@test.coachedbyabz.com` };
  const photos = await db.progressPhoto.findMany({ where: { client: { user: { email: emails } } } });
  for (const ph of photos) fs.rmSync(path.join(storageRoot, ph.storageKey), { force: true });
  await db.lead.deleteMany({ where: { email: emails } });
  await db.communityMessage.deleteMany({ where: { body: { contains: run } } }); // the coach's test messages
  await db.pushSubscription.deleteMany({ where: { endpoint: { contains: run } } });
  await db.user.deleteMany({ where: { email: emails, role: "CLIENT" } });
  await db.user.deleteMany({ where: { email: emails } });
  await db.$disconnect();
  await browser.close();
  const failed = results.filter((r) => r[0] === "FAIL").length;
  console.log(`\n${results.length - failed}/${results.length} journeys passed`);
  process.exitCode = failed ? 1 : process.exitCode;
}
