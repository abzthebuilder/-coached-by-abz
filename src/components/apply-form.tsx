"use client";
import { createContext, useContext, useEffect, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { submitApplicationAction } from "@/app/actions/apply";
import { BUDGET, EXPERIENCE, GOALS, HEARD_FROM, TRAINS_AT } from "@/content/apply";
import { PROGRAM_CHOICES, programByKey } from "@/content/programs";
import { cmToFtIn, ftInToCm, readBodyAnswers } from "@/lib/energy";
import { applyDraftValues, clearDraft, DAY_MS, loadDraft, readDraftValues, saveDraft } from "@/lib/form-draft";
import { ChoiceChips } from "./choice-chips";
import { FormMessage, PendingProvider, SubmitButton, useKeepAction } from "./form";

const opts = (list: readonly { key: string; label: string }[]) => list.map((x) => ({ value: x.key, label: x.label }));
const BIG = "mb-5 block heading text-[2rem] leading-tight";

type Step = {
  key: string;
  /** Shown when a required answer is missing or invalid. One message, or one per field when a screen has several. */
  need?: string | Record<string, string>;
  /** Extra check: returns a message if the answer can't be accepted. */
  check?: (form: HTMLFormElement) => string | null;
  /** The field the extra check is about, so its message shows under that box. */
  checkField?: string;
  body: ReactNode;
};

/** What's wrong, and which field it's about (if we know). */
type Problem = { msg: string; field?: string };
const ProblemContext = createContext<Problem | null>(null);
/** Fields with their own message slot underneath; anything else shows at the bottom of the card. */
const INLINE_ERRORS = new Set(["name", "email", "instagram", "experience", "daysPerWeek", "trainsAt"]);

/** The message for this field, right under it, when it's the one that needs fixing. */
function FieldError({ name }: { name: string }) {
  const p = useContext(ProblemContext);
  if (p?.field !== name) return null;
  return (
    <p id={`ap-err-${name}`} role="alert" className="mt-2 text-sm font-semibold text-warn">
      {p.msg}
    </p>
  );
}

/** Answers saved on this device while filling in the form, so a reload or a phone call doesn't lose them. */
const DRAFT_KEY = "abz-apply-draft";
const DRAFT_MAX_AGE = 14 * DAY_MS;
/** Never kept: the spam trap, and the two agreement boxes (ticked fresh each time). */
const NOT_SAVED = ["website", "terms", "consent"];
const HEIGHT_FIELDS = ["heightFt", "heightIn", "heightCm"];
/** Saved answers, for the parts of the form that keep their own state (height). */
const DraftContext = createContext<Record<string, string> | null>(null);

/** Same rules as the server: "@name", "name" or a profile link. */
function instagramProblem(form: HTMLFormElement) {
  const raw = String(new FormData(form).get("instagram") ?? "");
  const ig = raw
    .replace(/^https?:\/\/(www\.)?instagram\.com\//i, "")
    .replace(/[/?#].*$/, "")
    .replace(/^@/, "")
    .trim();
  return ig && !/^(?!.*\.\.)[A-Za-z0-9._]{1,30}$/.test(ig) ? "Check your Instagram username." : null;
}

function Question({ id, label, hint, children }: { id: string; label: string; hint?: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className={BIG}>
        {label}
      </label>
      {hint && <p className="-mt-3 mb-5 text-mute">{hint}</p>}
      {children}
    </div>
  );
}

const digitsOnly = (v: string, max: number) => v.replace(/[^0-9]/g, "").slice(0, max);
const UNIT_INPUT = "inner-input tabular min-w-0 flex-1 bg-transparent py-3 pl-3.5 text-[16px]";
const UNIT_BOX = "unit-box pr-3";

/** Age, sex and height on one screen. Height in feet and inches or cm, whichever they know. */
function AboutYou() {
  const [unit, setUnit] = useState<"ft" | "cm">("ft");
  const [ft, setFt] = useState("");
  const [inch, setInch] = useState("");
  const [cm, setCm] = useState("");
  const saved = useContext(DraftContext);
  useEffect(() => {
    if (!saved) return;
    setUnit(saved.heightCm && !saved.heightFt ? "cm" : "ft");
    setFt(saved.heightFt ?? "");
    setInch(saved.heightIn ?? "");
    setCm(saved.heightCm ?? "");
  }, [saved]);
  function switchUnit() {
    if (unit === "ft" && ft) setCm(String(Math.round(ftInToCm(Number(ft), Number(inch || 0)))));
    if (unit === "cm" && cm) {
      const v = cmToFtIn(Number(cm));
      setFt(String(v.ft));
      setInch(String(v.inches));
    }
    setUnit(unit === "ft" ? "cm" : "ft");
  }
  return (
    <div>
      <h2 className={BIG}>A few details about you</h2>
      <p className="-mt-3 mb-5 text-mute">So I can work out your starting calories.</p>
      <div className="space-y-5">
        <div>
          <label htmlFor="ap-age" className="label">
            Age
          </label>
          <input id="ap-age" className="field tabular max-w-32" name="age" inputMode="numeric" autoComplete="off" maxLength={3} />
        </div>
        <ChoiceChips
          name="sex"
          legend="Sex"
          options={[
            { value: "MALE", label: "Male" },
            { value: "FEMALE", label: "Female" },
          ]}
          required={false}
        />
        <div>
          <div className="flex items-baseline justify-between gap-3">
            <span className="label" id="ap-height">
              Height
            </span>
            <button type="button" onClick={switchUnit} className="min-h-11 px-1 text-sm font-semibold text-gold underline underline-offset-4">
              {unit === "ft" ? "Use cm" : "Use feet and inches"}
            </button>
          </div>
          {unit === "ft" ? (
            <div className="grid grid-cols-2 gap-2" role="group" aria-labelledby="ap-height">
              <label className={UNIT_BOX}>
                <input className={UNIT_INPUT} name="heightFt" inputMode="numeric" aria-label="Feet" value={ft} onChange={(e) => setFt(digitsOnly(e.target.value, 1))} />
                <span className="text-mute">ft</span>
              </label>
              <label className={UNIT_BOX}>
                <input className={UNIT_INPUT} name="heightIn" inputMode="numeric" aria-label="Inches" value={inch} onChange={(e) => setInch(digitsOnly(e.target.value, 2))} />
                <span className="text-mute">in</span>
              </label>
            </div>
          ) : (
            <label className={UNIT_BOX}>
              <input className={UNIT_INPUT} name="heightCm" inputMode="numeric" aria-label="Height in cm" value={cm} onChange={(e) => setCm(digitsOnly(e.target.value, 3))} />
              <span className="text-mute">cm</span>
            </label>
          )}
        </div>
      </div>
    </div>
  );
}

const ALL_STEPS: Step[] = [
  {
    key: "contact",
    need: { name: "Enter your name.", email: "Enter a valid email address." },
    check: instagramProblem,
    checkField: "instagram",
    body: (
      <div>
        <h2 className={BIG}>Your details</h2>
        <div className="space-y-5">
          <div>
            <label htmlFor="ap-name" className="label">
              What&apos;s your name?
            </label>
            <input id="ap-name" className="field" name="name" autoComplete="name" required maxLength={120} />
            <FieldError name="name" />
          </div>
          <div>
            <label htmlFor="ap-email" className="label">
              What&apos;s your email?
            </label>
            <input id="ap-email" className="field" name="email" type="email" inputMode="email" autoComplete="email" required maxLength={200} />
            <FieldError name="email" />
          </div>
          <div>
            <label htmlFor="ap-instagram" className="label">
              What&apos;s your Instagram? (optional)
            </label>
            <input
              id="ap-instagram"
              className="field"
              name="instagram"
              placeholder="@yourname"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              maxLength={80}
            />
            <FieldError name="instagram" />
          </div>
        </div>
      </div>
    ),
  },
  {
    key: "goal",
    need: "Choose your main goal.",
    body: <ChoiceChips name="goal" legend="What's your main goal?" options={opts(GOALS)} cols={1} legendClassName={BIG} />,
  },
  {
    key: "about",
    need: "Tell me a little more about your goals.",
    check: (form) => (String(new FormData(form).get("about") ?? "").trim().length < 10 ? "Tell me a little more about your goals." : null),
    body: (
      <Question id="ap-about" label="Tell me about your goals" hint="What do you want to change, and why now?">
        <textarea id="ap-about" className="field min-h-36" name="about" required minLength={10} maxLength={3000} />
      </Question>
    ),
  },
  {
    key: "you",
    check: (form) => {
      const fd = new FormData(form);
      const r = readBodyAnswers((n) => String(fd.get(n) ?? ""));
      return r.ok ? null : r.message;
    },
    body: <AboutYou />,
  },
  {
    key: "training",
    need: {
      experience: "Choose your training experience.",
      daysPerWeek: "Choose how many days a week you can train.",
      trainsAt: "Choose where you'll train.",
    },
    body: (
      <div>
        <h2 className={BIG}>Your training</h2>
        <div className="space-y-6">
          <div>
            <ChoiceChips name="experience" legend="What's your training experience?" options={opts(EXPERIENCE)} cols={1} />
            <FieldError name="experience" />
          </div>
          <div>
            <ChoiceChips
              name="daysPerWeek"
              legend="How many days a week can you train?"
              options={[1, 2, 3, 4, 5, 6, 7].map((n) => ({ value: String(n), label: String(n) }))}
              cols={7}
            />
            <FieldError name="daysPerWeek" />
          </div>
          <div>
            <ChoiceChips name="trainsAt" legend="Where will you train?" options={opts(TRAINS_AT)} cols={3} />
            <FieldError name="trainsAt" />
          </div>
        </div>
      </div>
    ),
  },
  {
    key: "injuries",
    body: (
      <Question id="ap-injuries" label="Any injuries, or anything else I should know?" hint="Optional. Tap Next to skip.">
        <textarea id="ap-injuries" className="field min-h-28" name="injuries" maxLength={3000} />
      </Question>
    ),
  },
  {
    key: "program",
    need: "Choose a programme, or Not sure yet.",
    body: (
      <ChoiceChips
        name="program"
        legend="Which programme are you interested in?"
        hint="Not sure? That's fine, we'll work it out together."
        options={opts(PROGRAM_CHOICES)}
        cols={1}
        legendClassName={BIG}
      />
    ),
  },
  {
    key: "budget",
    need: "Choose how much you're willing to invest.",
    body: (
      <ChoiceChips
        name="budget"
        legend="How much are you willing to invest in your coaching, in total?"
        hint="In total, not per month. This helps me recommend the right option for you."
        options={opts(BUDGET)}
        cols={1}
        legendClassName={BIG}
      />
    ),
  },
  {
    key: "agree",
    need: "Please tick both boxes to send your application.",
    body: (
      <div className="space-y-3">
        <h2 className={BIG}>Last step</h2>
        <div className="pb-3">
          <ChoiceChips
            name="heardFrom"
            legend="How did you hear about me? (optional)"
            options={HEARD_FROM.map((h) => ({ value: h, label: h }))}
            cols={2}
            required={false}
          />
        </div>
        <label className="flex gap-3 rounded-xl border border-line bg-char-2 p-4 text-sm text-mute">
          <input type="checkbox" name="terms" required className="mt-0.5 h-5 w-5 shrink-0 accent-[#d4af37]" />
          <span>
            I&apos;m 18 or over, my answers are true to the best of my knowledge, and I agree to the{" "}
            <a href="/terms" target="_blank" rel="noopener" className="text-gold underline underline-offset-4">
              terms and health disclaimer
            </a>
            .
          </span>
        </label>
        <label className="flex gap-3 rounded-xl border border-line bg-char-2 p-4 text-sm text-mute">
          <input type="checkbox" name="consent" required className="mt-0.5 h-5 w-5 shrink-0 accent-[#d4af37]" />
          <span>
            I agree to Coached by ABZ using my answers, including anything I&apos;ve shared about injuries, to review my application, as explained in
            the{" "}
            <a href="/privacy" target="_blank" rel="noopener" className="text-gold underline underline-offset-4">
              privacy policy
            </a>
            .
          </span>
        </label>
      </div>
    ),
  },
];

/** The application form, a few questions at a time. Answers are kept when going back, and checked before moving on. */
/** `program`: chosen on a programme card, so that question is skipped and shown at the top instead. */
export function ApplyForm({ program }: { program?: string }) {
  const chosen = programByKey(program);
  const STEPS = chosen ? ALL_STEPS.filter((s) => s.key !== "program") : ALL_STEPS;
  const router = useRouter();
  const { state, onSubmit, pending } = useKeepAction(submitApplicationAction);
  const [at, setAt] = useState(0);
  const [error, setError] = useState<Problem | null>(null);
  const [savedAnswers, setSavedAnswers] = useState<Record<string, string> | null>(null);
  const [restored, setRestored] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const top = useRef<HTMLDivElement>(null);
  const moved = useRef(false);
  const sent = useRef(false);
  /** Set by Start again, so the step change it causes doesn't save the old answers straight back. */
  const skipSave = useRef(false);
  const atRef = useRef(0);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const last = at === STEPS.length - 1;
  atRef.current = at;

  function saveNow(el = form.current) {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    if (sent.current || !el) return;
    saveDraft(DRAFT_KEY, readDraftValues(el, NOT_SAVED), { step: STEPS[atRef.current].key });
  }
  function saveSoon() {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(saveNow, 400);
  }

  // Coming back to the form: put back what they'd answered and return to the question they were on.
  useEffect(() => {
    const f = form.current;
    const d = loadDraft(DRAFT_KEY, DRAFT_MAX_AGE);
    if (f && d) {
      applyDraftValues(f, d.values, [...NOT_SAVED, ...HEIGHT_FIELDS]);
      setSavedAnswers(d.values);
      const i = STEPS.findIndex((s) => s.key === d.extra?.step);
      if (i > 0) setAt(i);
      setRestored(true);
    }
    return () => saveNow(f); // leaving the page: keep what's there (the ref is already cleared by now)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function startAgain() {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    skipSave.current = true;
    form.current?.reset();
    clearDraft(DRAFT_KEY);
    setSavedAnswers({});
    setRestored(false);
    clearInvalid();
    go(0);
  }

  /** The problem with step i, or null if its answers are fine. */
  function problem(i: number): Problem | null {
    const f = form.current;
    const el = f?.querySelector<HTMLElement>(`[data-step="${i}"]`);
    if (!f || !el) return null;
    const fields = el.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("input, textarea");
    const { need } = STEPS[i];
    for (const field of fields)
      if (!field.checkValidity()) return { msg: (typeof need === "string" ? need : need?.[field.name]) ?? "Check your answer.", field: field.name };
    const msg = STEPS[i].check?.(f);
    return msg ? { msg, field: STEPS[i].checkField } : null;
  }

  /** Red outline on the box that needs fixing, linked to its message for screen readers. */
  function markInvalid(p: Problem) {
    clearInvalid();
    if (!p.field) return;
    for (const el of form.current?.querySelectorAll<HTMLElement>(`[name="${p.field}"]:not([type=radio]):not([type=checkbox])`) ?? []) {
      el.setAttribute("aria-invalid", "true");
      if (INLINE_ERRORS.has(p.field)) el.setAttribute("aria-describedby", `ap-err-${p.field}`);
    }
  }
  function clearInvalid() {
    for (const el of form.current?.querySelectorAll<HTMLElement>("[aria-invalid]") ?? []) {
      el.removeAttribute("aria-invalid");
      el.removeAttribute("aria-describedby");
    }
  }

  function go(i: number, p: Problem | null = null) {
    moved.current = true;
    setError(p);
    if (p) markInvalid(p);
    setAt(i);
  }

  function next() {
    const p = problem(at);
    if (p) {
      setError(p);
      markInvalid(p);
      // Put the cursor in the box that needs fixing (choices are left alone: they're all in view).
      const step = form.current?.querySelector(`[data-step="${at}"]`);
      const box =
        (p.field && step?.querySelector<HTMLElement>(`[name="${p.field}"]:not([type=radio]):not([type=checkbox])`)) ||
        step?.querySelector<HTMLElement>("input:invalid:not([type=radio]):not([type=checkbox]), textarea:invalid");
      box?.focus();
      return;
    }
    go(Math.min(at + 1, STEPS.length - 1));
  }

  // Keep the question they're on, so coming back returns them there.
  useEffect(() => {
    if (skipSave.current) skipSave.current = false;
    else if (moved.current) saveNow();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [at]);

  function submit(e: FormEvent<HTMLFormElement>) {
    for (let i = 0; i < STEPS.length; i++) {
      const p = problem(i);
      if (p) {
        e.preventDefault();
        return go(i, p);
      }
    }
    setError(null);
    saveNow();
    onSubmit(e);
  }

  // Enter on a one-line answer moves on, instead of sending the form early.
  function onKeyDown(e: KeyboardEvent<HTMLFormElement>) {
    const t = e.target as HTMLElement;
    if (e.key === "Enter" && t instanceof HTMLInputElement && t.type !== "checkbox" && !last) {
      e.preventDefault();
      next();
    }
  }

  // New question: bring it into view and put the cursor in it (not on first load, so the keyboard doesn't pop up).
  useEffect(() => {
    if (!moved.current) return;
    const box = top.current;
    if (box) window.scrollTo({ top: Math.max(0, box.getBoundingClientRect().top + window.scrollY - 90), behavior: "smooth" });
    const el = form.current?.querySelector<HTMLElement>(`[data-step="${at}"]`);
    const input = el?.querySelector<HTMLElement>("input:not([type=radio]):not([type=checkbox]), textarea");
    (input ?? el)?.focus({ preventScroll: true });
  }, [at]);

  useEffect(() => {
    if (state?.ok) {
      sent.current = true;
      if (saveTimer.current) clearTimeout(saveTimer.current);
      clearDraft(DRAFT_KEY);
      router.push("/apply?sent=1");
      window.scrollTo(0, 0);
    } else if (state?.error) {
      // The server found a problem: go to the question it's about, if we can tell which one.
      const i = STEPS.findIndex((_, n) => problem(n));
      if (i >= 0) go(i, problem(i) ?? { msg: state.error });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, router]);

  return (
    <div ref={top}>
      {chosen && (
        <div className="mb-5 flex items-center justify-between gap-3 rounded-2xl border border-gold/60 bg-gold/10 p-4">
          <div>
            <div className="eyebrow">You&apos;re applying for</div>
            <div className="heading text-[1.75rem] leading-tight">ABZ {chosen.name}</div>
            <div className="text-sm text-mute">{chosen.months} months</div>
          </div>
          <a href="/coaching#programmes" className="flex min-h-11 items-center px-2 text-sm font-semibold text-gold underline underline-offset-4">
            Change
          </a>
        </div>
      )}
      {restored && (
        <div role="status" className="mb-5 flex items-center justify-between gap-3 border border-gold/40 bg-gold/10 px-4 py-2.5 text-sm text-bone">
          <span>Welcome back. Your answers so far are saved.</span>
          <button type="button" onClick={startAgain} className="min-h-11 shrink-0 px-1 font-semibold text-gold">
            Start again
          </button>
        </div>
      )}
      <div className="mb-5" aria-live="polite">
        <div className="flex items-center justify-between text-sm text-mute">
          <span>
            Step {at + 1} of {STEPS.length}
          </span>
        </div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-char-3" aria-hidden>
          <div className="h-full rounded-full bg-gold transition-[width] duration-300" style={{ width: `${((at + 1) / STEPS.length) * 100}%` }} />
        </div>
      </div>
      <form
        ref={form}
        method="post"
        noValidate
        onSubmit={submit}
        onKeyDown={onKeyDown}
        onInput={() => {
          if (error) {
            setError(null);
            clearInvalid();
          }
          saveSoon();
        }}
        className="relative"
      >
        {/* Hidden from people; spam bots fill it in. Named so that browsers and password managers never autofill it
            (an autofilled "company" box would quietly bin a real application). */}
        <div aria-hidden className="absolute -left-[9999px] h-0 overflow-hidden">
          <label>
            Website (leave this empty)
            <input name="website" type="text" tabIndex={-1} autoComplete="off" data-1p-ignore data-lpignore="true" data-bwignore data-form-type="other" />
          </label>
        </div>
        {chosen && <input type="hidden" name="program" value={chosen.key} />}
        <PendingProvider pending={pending}>
          <div className="rounded-2xl border border-line bg-char p-5">
            <ProblemContext.Provider value={error}>
              <DraftContext.Provider value={savedAnswers}>
                {STEPS.map((s, i) => (
                  <section key={s.key} data-step={i} hidden={i !== at} tabIndex={-1} className="outline-none" aria-label={`Step ${i + 1} of ${STEPS.length}`}>
                    {s.body}
                  </section>
                ))}
              </DraftContext.Provider>
            </ProblemContext.Provider>
            {error && !(error.field && INLINE_ERRORS.has(error.field)) && (
              <p role="alert" className="mt-4 text-sm font-semibold text-warn">
                {error.msg}
              </p>
            )}
            {last && !error && (
              <div className="mt-4">
                <FormMessage state={state} />
              </div>
            )}
          </div>
          <div className="mt-4 flex gap-3">
            {at > 0 && (
              <button type="button" onClick={() => go(at - 1)} disabled={pending} className="min-h-12 rounded-xl border border-line px-6 font-semibold">
                Back
              </button>
            )}
            {last ? (
              <SubmitButton className="flex-1" pendingText="Sending…">
                Send application
              </SubmitButton>
            ) : (
              <button type="button" onClick={next} className="min-h-12 flex-1 rounded-xl bg-gold font-semibold text-ink">
                Next
              </button>
            )}
          </div>
        </PendingProvider>
      </form>
    </div>
  );
}
