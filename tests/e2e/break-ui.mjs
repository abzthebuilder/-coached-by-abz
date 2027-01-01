// "Break the UI": visits every screen as the worst-case accounts (npm run db:seed:worst) at a small
// phone, an iPhone and desktop width, and reports anything that spills off the screen, gets cut off,
// shows raw values (NaN, undefined), reads "1 sets", or prints big numbers without commas.
// Full-page screenshots go to OUT_DIR for a visual check.
//   OUT_DIR=/tmp/break-ui BASE_URL=http://localhost:3000 node tests/e2e/break-ui.mjs
import { createRequire } from "node:module";
import path from "node:path";
import fs from "node:fs";

const require = createRequire(import.meta.url);
let pw;
try { pw = require("playwright"); } catch { pw = require(path.join(process.env.NODE_PATH || "/opt/node22/lib/node_modules", "playwright")); }
const { chromium } = pw;
const { PrismaClient } = require(path.resolve("node_modules/@prisma/client"));
const { PrismaPg } = require(path.resolve("node_modules/@prisma/adapter-pg"));
require(path.resolve("node_modules/dotenv")).config();

const base = process.env.BASE_URL || "http://localhost:3000";
const out = process.env.OUT_DIR || "break-ui-shots";
const only = process.env.ONLY ? new RegExp(process.env.ONLY) : null;
fs.mkdirSync(out, { recursive: true });
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });

const COACH = { email: "coach@worst.test", password: "worst-coach-pass-1" };
const PW = "worst-client-pass-1";
const coach = await db.user.findUniqueOrThrow({ where: { email: COACH.email } });
const client = async (email) => db.clientProfile.findFirstOrThrow({ where: { user: { email } }, include: { user: true } });
const A = await client("aleksandra.wisniewska-kowalczyk@northwind-industries-holdings.example.com");
const J = await client("jo@b.co");
const Ch = await client("first.last+coaching-notifications@example.com");
const D = await client("ngochan.dang@example.com");
const S = await client("sean.obrien@example.com");
const N = await client("noor.abdulrahman@example.com");
const leadBy = (email) => db.lead.findFirstOrThrow({ where: { coachId: coach.id, email } });
const bigT = await db.workoutTemplate.findFirstOrThrow({ where: { coachId: coach.id, name: { startsWith: "Upper Body" } } });
const emptyT = await db.workoutTemplate.findFirstOrThrow({ where: { coachId: coach.id, name: "New workout" } });
const aPw = await db.planWorkout.findFirstOrThrow({ where: { plan: { clientId: A.id } } });
const aCi = await db.checkIn.findFirstOrThrow({ where: { clientId: A.id }, orderBy: { createdAt: "desc" } });
const aCiReplied = await db.checkIn.findFirstOrThrow({ where: { clientId: A.id, replies: { some: {} } }, orderBy: { createdAt: "desc" } });

const VIEWS = ["overview", "messages", "plan", "nutrition", "tasks", "logs", "check-ins", "profile"];
const pages = [
  { who: COACH, label: "coach", paths: [
    "/coach", "/coach/leads", `/coach/leads/${(await leadBy("bartholomew.fitzgerald@northwind-industries-holdings.example.com")).id}`,
    `/coach/leads/${(await leadBy("jo.k@b.co")).id}`, `/coach/leads/${(await leadBy("older@example.com")).id}`,
    `/coach/leads/${(await leadBy(A.user.email)).id}`, "/coach/check-ins",
    ...VIEWS.map((v) => `/coach/clients/${A.id}?view=${v}`),
    ...["overview", "plan", "nutrition", "logs", "check-ins", "profile"].map((v) => `/coach/clients/${J.id}?view=${v}`),
    ...["overview", "plan", "logs", "check-ins", "tasks"].map((v) => `/coach/clients/${Ch.id}?view=${v}`),
    `/coach/clients/${D.id}?view=overview`, `/coach/clients/${S.id}?view=overview`, `/coach/clients/${N.id}?view=overview`,
    "/coach/templates", `/coach/templates/${bigT.id}`, `/coach/templates/${emptyT.id}`,
    "/coach/community", "/coach/community?tab=reports", "/coach/community?tab=members", "/coach/settings", "/coach/messages", "/coach/stats", "#menu",
  ] },
  { who: { email: A.user.email, password: PW }, label: "aleksandra", paths: [
    "/app", "/app/training", `/app/training/log/${aPw.id}`, "/app/nutrition", "/app/nutrition/add?meal=SNACKS", "/app/progress",
    "/app/check-ins", `/app/check-ins/${aCi.id}`, `/app/check-ins/${aCiReplied.id}`, "/app/check-ins/new", "/app/community", "/app/messages", "/app/account", "#menu",
  ] },
  { who: { email: J.user.email, password: PW }, label: "jo", paths: ["/app", "/app/training", "/app/nutrition", "/app/progress", "/app/check-ins", "/app/community"] },
  { who: { email: Ch.user.email, password: PW }, label: "christopher", paths: ["/app", "/app/training", "/app/nutrition", "/app/progress", "/app/check-ins"] },
  { who: { email: N.user.email, password: PW }, label: "noor", paths: ["/app", "/app/community", "/app/messages"] },
  { who: null, label: "public", paths: ["/", "/coaching", "/apply", "/about"] },
];

const WIDTHS = [
  { name: "320", viewport: { width: 320, height: 640 }, isMobile: true, hasTouch: true },
  { name: "390", viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
  { name: "1280", viewport: { width: 1280, height: 900 } },
];

// Runs in the page: everything we can detect without looking.
function inspect() {
  const vw = document.documentElement.clientWidth;
  const found = [];
  const describe = (el) => {
    const t = (el.innerText || el.getAttribute("aria-label") || el.tagName).replace(/\s+/g, " ").trim().slice(0, 70);
    return `<${el.tagName.toLowerCase()}> "${t}"`;
  };
  const scrollsX = (el) => {
    for (let p = el.parentElement; p; p = p.parentElement) {
      const o = getComputedStyle(p).overflowX;
      if (o === "auto" || o === "scroll") return true;
    }
    return false;
  };
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) return false;
    const s = getComputedStyle(el);
    if (s.visibility === "hidden" || s.display === "none") return false;
    return !el.closest("dialog:not([open]), [hidden], .sr-only");
  };
  if (document.documentElement.scrollWidth > vw + 1) found.push(["page-scrolls-sideways", `page is ${document.documentElement.scrollWidth}px wide on a ${vw}px screen`]);
  const all = [...document.body.querySelectorAll("*")].filter(visible);
  const seen = new Set();
  for (const el of all) {
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    // (r.right < 0: deliberately parked off-screen, like the form's hidden anti-spam field)
    if ((r.right > vw + 1 || r.left < -1) && r.right > 0 && s.position !== "fixed" && !scrollsX(el)) {
      // report the outermost offender only
      if (![...seen].some((x) => x.contains(el))) { seen.add(el); found.push(["off-screen", `${describe(el)} spans ${Math.round(r.left)}–${Math.round(r.right)}px`]); }
    }
    // (only what's on screen: a box inside a closed menu can't look cut off; menus are checked open via #menu)
    if ((el.children.length === 0 || [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) && el.checkVisibility()) {
      const clipX = el.scrollWidth > el.clientWidth + 1 && ["hidden", "clip"].includes(s.overflowX);
      const clipY = el.scrollHeight > el.clientHeight + 2 && ["hidden", "clip"].includes(s.overflowY) && s.webkitLineClamp === "none";
      if (clipX && s.textOverflow !== "ellipsis") found.push(["cut-off", `${describe(el)} cut off with no …`]);
      else if (clipX || (s.webkitLineClamp !== "none" && el.scrollHeight > el.clientHeight + 2)) {
        const full = el.title || el.closest("[title]")?.title || el.closest("a, button")?.getAttribute("aria-label") ||
          el.parentElement?.querySelector(":scope > button[aria-expanded]"); // a "Read all" toggle next to it
        found.push(["truncated", `${describe(el)}${full ? "" : " (no way to read the rest here)"}`]);
      } else if (clipY) found.push(["cut-off", `${describe(el)} cut off at the bottom`]);
      // text spilling past its own box (no wrap opportunity)
      if (s.overflowX === "visible" && el.scrollWidth > el.clientWidth + 2 && el.clientWidth > 0 && !["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName) && s.display !== "inline")
        found.push(["spills", `${describe(el)} text spills ${el.scrollWidth - el.clientWidth}px past its box`]);
    }
  }
  for (const svg of document.querySelectorAll("svg[viewBox]")) {
    if (!visible(svg)) continue;
    const vb = svg.viewBox.baseVal;
    const r = svg.getBoundingClientRect();
    if (vb.width === vb.height && Math.abs(r.width - r.height) > 2 && r.width < 64) found.push(["squished-icon", `icon is ${Math.round(r.width)}×${Math.round(r.height)} in ${describe(svg.parentElement)}`]);
  }
  for (const img of document.querySelectorAll("img")) {
    if (!visible(img) || !img.naturalWidth) continue;
    const r = img.getBoundingClientRect();
    const fit = getComputedStyle(img).objectFit;
    const ratio = (r.width / r.height) / (img.naturalWidth / img.naturalHeight);
    if ((ratio > 1.05 || ratio < 0.95) && !["cover", "contain"].includes(fit)) found.push(["stretched-image", `${img.alt || img.src.slice(-30)} drawn ${Math.round(r.width)}×${Math.round(r.height)} from ${img.naturalWidth}×${img.naturalHeight}`]);
    if (!img.complete || img.naturalWidth === 0) found.push(["broken-image", img.alt || img.src]);
  }
  const text = document.body.innerText;
  for (const m of text.matchAll(/(.{0,30})\b(NaN|undefined|null|Invalid Date|\[object Object\]|Infinity)\b(.{0,20})/g)) found.push(["raw-value", m[0].replace(/\s+/g, " ")]);
  const PL = "sets|days|workouts|reps|weeks|members|messages|clients|leads|photos|weigh-ins|check-ins|tasks|times|items|foods|entries|months|hours|minutes|replies|applications|invites|people|exercises|meals|reports|reactions|weeks";
  for (const m of text.matchAll(new RegExp(`(^|[^\\d.,])(1) (${PL})\\b(.{0,15})`, "gim"))) found.push(["plural", `"${m[2]} ${m[3]}${m[4]}"`]);
  for (const m of text.matchAll(/(.{0,25})(?<![\d,.£:/+#-])(\d{4,})(?![\d,.:/%-])(.{0,15})/g)) {
    const n = m[2];
    if (/^(19|20)\d\d$/.test(n) && n.length === 4) continue; // a year
    if (/\+\d[\d ]*$/.test(m[1])) continue; // part of a phone number
    found.push(["no-comma", `${n} in "${m[0].replace(/\s+/g, " ").trim()}"`]);
  }
  return found;
}

async function login(page, who) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(who.email);
  await page.getByLabel("Password").fill(who.password);
  await page.getByRole("button", { name: "Log in" }).click();
  await page.waitForURL(/\/(app|coach)/, { timeout: 15000 });
}

const browser = await chromium.launch();
const report = {};
for (const w of WIDTHS) {
  for (const group of pages) {
    const ctx = await browser.newContext({ baseURL: base, viewport: w.viewport, isMobile: !!w.isMobile, hasTouch: !!w.hasTouch, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    if (group.who) await login(page, group.who);
    for (const p of group.paths) {
      const id = `${group.label} ${p}`;
      if (only && !only.test(id)) continue;
      if (p === "#menu") {
        await page.goto(group.label === "coach" ? "/coach" : "/app");
        await page.getByRole("button", { name: "Menu" }).click();
        await page.waitForTimeout(600);
      } else {
        const res = await page.goto(p, { waitUntil: "networkidle" });
        if (!res || res.status() >= 400) { (report[id] ??= {})[w.name] = [["http", `status ${res?.status()}`]]; continue; }
        await page.waitForTimeout(150);
      }
      const found = await page.evaluate(inspect);
      for (const e of errors.splice(0)) found.push(["js-error", e.slice(0, 160)]);
      (report[id] ??= {})[w.name] = found;
      if (w.name !== "1280" || /coach \/coach(\/leads)?$|#menu/.test(id)) {
        const file = `${w.name}-${id.replace(/[^a-z0-9]+/gi, "_").slice(0, 80)}.png`;
        await page.screenshot({ path: path.join(out, file), fullPage: p !== "#menu" });
      }
    }
    await ctx.close();
  }
}
await browser.close();
await db.$disconnect();

// Group identical findings across widths.
let total = 0;
for (const [id, byWidth] of Object.entries(report)) {
  const merged = new Map();
  for (const [wn, list] of Object.entries(byWidth)) for (const [kind, msg] of list) {
    const k = `${kind}: ${msg}`;
    merged.set(k, [...(merged.get(k) ?? []), wn]);
  }
  if (!merged.size) continue;
  console.log(`\n## ${id}`);
  for (const [k, ws] of merged) { total++; console.log(`  [${ws.join(",")}] ${k}`); }
}
fs.writeFileSync(path.join(out, "report.json"), JSON.stringify(report, null, 1));
console.log(`\n${total} findings. Screenshots in ${out}`);
