"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ACTIVITY,
  activityOf,
  bmr,
  goalTarget,
  PACES,
  defaultPhase,
  referenceWeight,
  round10,
  suggestActivity,
  type ActivityKey,
  type LogEstimate,
  type Phase,
  type Sex,
} from "@/lib/energy";
import { calculateMacros } from "@/lib/macros";
import { saveBodyStatsAction } from "@/app/actions/coach";
import { FormMessage, PendingProvider, SubmitButton, useKeepAction } from "./form";
import { Field, cx, fmtNum } from "./ui";

export type BodyStats = { sex: Sex | null; age: number | null; heightCm: number | null; bodyFatPct: number | null; activityLevel: ActivityKey | null };
export type MacroPick = { calories: number; proteinG: number; fatG: number };

const digits = (v: string, dot = false) => v.replace(dot ? /[^0-9.]/g : /[^0-9]/g, "");
const signed = (n: number, unit: string, dp = 0) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(n).toLocaleString("en-GB", { maximumFractionDigits: dp, minimumFractionDigits: dp })}${unit}`;

function Chips<T extends string | number>({ label, value, options, onChange, cols }: { label: string; value: T; options: { value: T; label: ReactNode }[]; onChange: (v: T) => void; cols: string }) {
  return (
    <div role="group" aria-label={label} className={cx("grid gap-2", cols)}>
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={cx(
            "press min-h-11 rounded-xl border px-2 text-sm font-semibold",
            value === o.value ? "border-gold bg-gold text-ink" : "border-line bg-ink text-bone",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/**
 * Coach-only. Works out maintenance calories (formula, and from the client's own logs when there's
 * enough), then a deficit or surplus for their goal, and suggested protein and fat. "Use these numbers"
 * saves their details and fills in the macro calculator.
 */
export function EnergyCalculator({
  clientId,
  stats,
  weight,
  avgSteps,
  stepDays,
  sessions,
  logs,
  goal,
  onUse,
}: {
  clientId: string;
  stats: BodyStats;
  weight: { kg: number; note: string } | null;
  avgSteps: number | null;
  stepDays: number;
  sessions: number;
  logs: LogEstimate;
  goal: string;
  onUse: (v: MacroPick) => void;
}) {
  const suggested = suggestActivity(avgSteps, sessions);
  const start = defaultPhase(goal);
  const [sex, setSex] = useState<Sex | "">(stats.sex ?? "");
  const [age, setAge] = useState(stats.age ? String(stats.age) : "");
  const [cm, setCm] = useState(stats.heightCm ? String(Math.round(stats.heightCm)) : "");
  const [imperial, setImperial] = useState(false);
  const [ft, setFt] = useState("");
  const [inch, setInch] = useState("");
  const [kg, setKg] = useState(weight ? String(weight.kg) : "");
  const [bf, setBf] = useState(stats.bodyFatPct ? String(stats.bodyFatPct) : "");
  // No guess: their saved level, else what their steps suggest, else nothing until the coach picks one.
  const [activity, setActivity] = useState<ActivityKey | null>(stats.activityLevel ?? suggested);
  // Their logs win once there's a solid month of them; a rough read starts on the formula.
  const [base, setBase] = useState<"formula" | "logs">(logs.ok && logs.solid ? "logs" : "formula");
  const [phase, setPhase] = useState<Phase>(start.phase);
  const [pct, setPct] = useState(start.pct);
  const [proteinPerKg, setProteinPerKg] = useState(start.phase === "CUT" ? 2 : 1.8);
  const [fatPerKg, setFatPerKg] = useState(0.8);
  const { state, onSubmit, pending } = useKeepAction(saveBodyStatsAction);
  // Fill the macro calculator only once their details have saved, so a typo never half-applies.
  const pick = useRef<MacroPick | null>(null);
  useEffect(() => {
    if (state?.ok && pick.current) onUse(pick.current);
    pick.current = null;
  }, [state, onUse]);

  const toggleUnits = () => {
    if (imperial) {
      const total = Number(ft) * 12 + Number(inch || 0);
      if (total > 0) setCm(String(Math.round(total * 2.54)));
    } else if (Number(cm) > 0) {
      const inches = Math.round(Number(cm) / 2.54);
      setFt(String(Math.floor(inches / 12)));
      setInch(String(inches % 12));
    }
    setImperial(!imperial);
  };

  const heightCm = imperial ? (Number(ft) * 12 + Number(inch || 0)) * 2.54 : Number(cm);
  const body = sex && Number(age) >= 13 && heightCm >= 120 && Number(kg) >= 30 ? { sex, age: Number(age), heightCm, weightKg: Number(kg), bodyFatPct: bf ? Number(bf) : null } : null;
  const rest = body ? bmr(body) : null;
  const formula = rest && activity ? round10(rest.kcal * activityOf(activity).factor) : null;
  const maint = base === "logs" && logs.ok ? logs.kcal : formula;
  const result = body && rest && maint ? goalTarget(maint, pct, body.weightKg, rest.kcal, body.sex) : null;
  const ref = body ? referenceWeight(body.weightKg, body.heightCm, body.bodyFatPct) : null;
  const proteinG = ref ? Math.round(ref.kg * proteinPerKg) : 0;
  const fatG = ref ? Math.round(ref.kg * fatPerKg) : 0;
  const macros = result ? calculateMacros({ calories: result.kcal, proteinG, fatG }) : null;

  return (
    <form
      onSubmit={(e) => {
        pick.current = result && macros && macros.errors.length === 0 ? { calories: result.kcal, proteinG, fatG } : null;
        onSubmit(e);
      }}
      className="space-y-5"
    >
      <PendingProvider pending={pending}>
        <input type="hidden" name="clientId" value={clientId} />
        <input type="hidden" name="sex" value={sex} />
        <input type="hidden" name="age" value={age} />
        <input type="hidden" name="heightCm" value={heightCm ? String(Math.round(heightCm * 10) / 10) : ""} />
        <input type="hidden" name="bodyFatPct" value={bf} />
        <input type="hidden" name="activityLevel" value={activity ?? ""} />

        {/* 1. About them */}
        <fieldset className="space-y-3">
          <legend className="eyebrow mb-2">1 · About them</legend>
          <div>
            <span className="label">Sex (the formula needs it)</span>
            <Chips label="Sex" value={sex} cols="grid-cols-2" onChange={setSex} options={[{ value: "MALE", label: "Male" }, { value: "FEMALE", label: "Female" }]} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Age">
              <input className="field tabular" inputMode="numeric" value={age} onChange={(e) => setAge(digits(e.target.value).slice(0, 3))} />
            </Field>
            <Field label="Weight (kg)" hint={weight ? weight.note : "Not logged yet. Ask them to weigh in."}>
              <input className="field tabular" inputMode="decimal" value={kg} onChange={(e) => setKg(digits(e.target.value, true).slice(0, 5))} />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <div className="flex items-baseline justify-between">
                <span className="label">Height</span>
                <button type="button" onClick={toggleUnits} className="min-h-8 text-xs font-semibold text-gold">
                  {imperial ? "Use cm" : "Use ft/in"}
                </button>
              </div>
              {imperial ? (
                <div className="grid grid-cols-2 gap-1.5">
                  <label className="flex items-center rounded-xl border border-line bg-ink pr-2 focus-within:outline focus-within:outline-2 focus-within:outline-gold">
                    <input className="tabular min-w-0 flex-1 bg-transparent py-3 pl-3 text-[16px] outline-none" inputMode="numeric" aria-label="Height, feet" value={ft} onChange={(e) => setFt(digits(e.target.value).slice(0, 1))} />
                    <span className="text-sm text-mute">ft</span>
                  </label>
                  <label className="flex items-center rounded-xl border border-line bg-ink pr-2 focus-within:outline focus-within:outline-2 focus-within:outline-gold">
                    <input className="tabular min-w-0 flex-1 bg-transparent py-3 pl-3 text-[16px] outline-none" inputMode="numeric" aria-label="Height, inches" value={inch} onChange={(e) => setInch(digits(e.target.value).slice(0, 2))} />
                    <span className="text-sm text-mute">in</span>
                  </label>
                </div>
              ) : (
                <label className="flex items-center rounded-xl border border-line bg-ink pr-3 focus-within:outline focus-within:outline-2 focus-within:outline-gold">
                  <input className="tabular min-w-0 flex-1 bg-transparent py-3 pl-3.5 text-[16px] outline-none" inputMode="numeric" aria-label="Height in cm" value={cm} onChange={(e) => setCm(digits(e.target.value).slice(0, 3))} />
                  <span className="text-sm text-mute">cm</span>
                </label>
              )}
            </div>
            <Field label="Body fat %" hint="Optional. Leave blank if you don't know it.">
              <input className="field tabular" inputMode="decimal" value={bf} onChange={(e) => setBf(digits(e.target.value, true).slice(0, 4))} />
            </Field>
          </div>
        </fieldset>

        {/* 2. Activity */}
        <fieldset>
          <legend className="eyebrow mb-1">2 · Everyday activity</legend>
          <p className="mb-2 text-sm text-mute">
            {avgSteps !== null
              ? `Averaging ${fmtNum(avgSteps)} steps a day (${stepDays} days logged in the last 2 weeks)${sessions ? `, with ${sessions} sessions a week on their plan` : ""}. "Suggested" is based on that.`
              : "Not enough steps logged in the last 2 weeks to suggest one, so pick from what they've told you."}
          </p>
          <div className="space-y-2" role="radiogroup" aria-label="Activity level">
            {ACTIVITY.map((a) => (
              <button
                key={a.key}
                type="button"
                role="radio"
                aria-checked={activity === a.key}
                onClick={() => setActivity(a.key)}
                className={cx(
                  "press flex w-full items-start justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left",
                  activity === a.key ? "border-gold bg-gold/10" : "border-line bg-ink",
                )}
              >
                <span className="min-w-0">
                  <span className={cx("block font-semibold", activity === a.key && "text-gold")}>
                    {a.label}
                    {a.key === suggested && <span className="ml-2 inline-block whitespace-nowrap rounded-full bg-gold/15 px-2 py-0.5 align-middle text-[11px] font-semibold text-gold">Suggested</span>}
                  </span>
                  <span className="block text-sm text-mute">{a.detail}</span>
                </span>
                <span className="tabular shrink-0 pt-0.5 text-sm text-mute">×{a.factor}</span>
              </button>
            ))}
          </div>
        </fieldset>

        {/* 3. Maintenance */}
        <section aria-live="polite">
          <h3 className="eyebrow mb-2">3 · Maintenance</h3>
          {!body || !rest || !formula || !activity ? (
            <p className="rounded-xl border border-dashed border-line p-3 text-sm text-mute">
              {body ? "Pick their everyday activity to see their numbers." : "Fill in sex, age, height and weight, and pick their activity, to see their numbers."}
            </p>
          ) : (
            <>
              <div className={cx("grid gap-2", logs.ok ? "grid-cols-2" : "grid-cols-1")}>
                <button
                  type="button"
                  aria-pressed={base === "formula"}
                  onClick={() => setBase("formula")}
                  className={cx("press rounded-xl border p-3 text-left", base === "formula" ? "border-gold bg-gold/10" : "border-line bg-ink")}
                >
                  <span className="block text-xs text-mute">From the formula</span>
                  <span className="tabular block font-display text-3xl leading-tight">{fmtNum(formula)}</span>
                  <span className="block text-xs text-mute">kcal a day</span>
                </button>
                {logs.ok && (
                  <button
                    type="button"
                    aria-pressed={base === "logs"}
                    onClick={() => setBase("logs")}
                    className={cx("press rounded-xl border p-3 text-left", base === "logs" ? "border-gold bg-gold/10" : "border-line bg-ink")}
                  >
                    <span className="block text-xs text-mute">From their logs</span>
                    <span className="tabular block font-display text-3xl leading-tight">{fmtNum(logs.kcal)}</span>
                    <span className="block text-xs text-mute">kcal a day</span>
                  </button>
                )}
              </div>
              <p className="mt-2 text-xs text-faint">
                Resting burn (BMR) {fmtNum(rest.kcal)} kcal ({rest.formula}) × {activityOf(activity).factor} for {activityOf(activity).label.toLowerCase()}.
              </p>
              {logs.ok ? (
                <p className="mt-1 text-xs text-faint">
                  Their logs: ate {fmtNum(logs.avgIntake)} kcal a day on average and weight moved {signed(logs.kgPerWeek, " kg", 2)} a week ({logs.calorieDays} days of food, {logs.weighIns} weigh-ins, last 4 weeks).{" "}
                  {logs.solid ? "Usually closer to the truth than any formula, as long as they log everything." : "Still a rough read: more days logged will firm it up."}
                </p>
              ) : (
                <p className="mt-1 text-xs text-faint">
                  From their logs: not enough yet ({logs.calorieDays} days of food, {logs.weighIns} weigh-ins in the last 4 weeks). {logs.reason}
                </p>
              )}
            </>
          )}
        </section>

        {/* 4. Goal */}
        <fieldset>
          <legend className="eyebrow mb-2">4 · Goal</legend>
          <Chips
            label="Goal"
            value={phase}
            cols="grid-cols-3"
            onChange={(p) => {
              setPhase(p);
              setPct(p === "CUT" ? -15 : p === "BULK" ? 5 : 0);
              setProteinPerKg(p === "CUT" ? 2 : 1.8);
            }}
            options={[
              { value: "CUT", label: "Fat loss" },
              { value: "MAINTAIN", label: "Maintain" },
              { value: "BULK", label: "Build muscle" },
            ]}
          />
          {phase !== "MAINTAIN" && (
            <div className="mt-2">
              <Chips
                label="Pace"
                value={pct}
                cols={PACES[phase].length === 4 ? "grid-cols-2 min-[420px]:grid-cols-4" : "grid-cols-3"}
                onChange={setPct}
                options={PACES[phase].map((p) => ({
                  value: p.pct,
                  label: (
                    <span className="flex flex-col leading-tight">
                      <span>{p.label}</span>
                      <span className="text-[11px] font-medium opacity-70">{signed(p.pct, "%")}</span>
                    </span>
                  ),
                }))}
              />
            </div>
          )}
          {result && (
            <div className="mt-3 rounded-xl border border-gold/40 bg-gold/5 p-4">
              <div className="text-sm text-mute">Calorie target</div>
              <div className="tabular font-display text-5xl leading-none text-gold">
                {fmtNum(result.kcal)}
                <span className="ml-1 text-xl text-mute">kcal</span>
              </div>
              <p className="mt-2 text-sm">
                {result.perDay === 0
                  ? "Same as maintenance: weight should hold steady."
                  : `${signed(result.perDay, " kcal")} a day, about ${signed(result.kgPerWeek, " kg", 2)} a week (${signed(result.pctBodyPerWeek, "%", 1)} of body weight).`}
              </p>
              {result.warnings.map((w) => (
                <p key={w} className="mt-2 text-sm text-warn">
                  {w}
                </p>
              ))}
            </div>
          )}
        </fieldset>

        {/* 5. Protein & fat */}
        <fieldset>
          <legend className="eyebrow mb-2">5 · Protein &amp; fat</legend>
          <span className="label">Protein per kg</span>
          <Chips
            label="Protein per kg"
            value={proteinPerKg}
            cols="grid-cols-4"
            onChange={setProteinPerKg}
            options={[1.6, 1.8, 2, 2.2].map((v) => ({ value: v, label: `${v.toFixed(1)} g` }))}
          />
          <span className="label mt-3">Fat per kg</span>
          <Chips label="Fat per kg" value={fatPerKg} cols="grid-cols-3" onChange={setFatPerKg} options={[0.6, 0.8, 1].map((v) => ({ value: v, label: `${v.toFixed(1)} g` }))} />
          {result && ref && macros && (
            <>
              <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                {(
                  [
                    ["Protein", proteinG],
                    ["Carbs", macros.errors.length ? null : macros.carbsG],
                    ["Fat", fatG],
                  ] as const
                ).map(([l, g]) => (
                  <div key={l} className="rounded-xl bg-char-2 p-2.5">
                    <div className="text-xs text-mute">{l}</div>
                    <div className="tabular font-display text-2xl">{g === null ? "–" : fmtNum(g)}<span className="text-sm text-mute">g</span></div>
                  </div>
                ))}
              </div>
              {ref.why && <p className="mt-2 text-xs text-faint">Protein and fat use {ref.why} rather than their full weight, because needs follow lean mass.</p>}
              {macros.errors.map((m) => (
                <p key={m} className="mt-2 text-sm text-warn">{m}</p>
              ))}
            </>
          )}
        </fieldset>

        <FormMessage state={state} />
        <SubmitButton className="w-full" pendingText="Saving their details…">
          {result ? "Use these numbers" : "Save their details"}
        </SubmitButton>
        <p className="-mt-2 text-center text-xs text-faint">
          {result ? "Saves their details and fills in the macro calculator below, ready to review." : "Saves what you've filled in so far on their profile."}
        </p>
      </PendingProvider>
    </form>
  );
}
