"use client";
import { useRef, useState } from "react";
import { REP_GROUPS, REP_OPTIONS, SET_OPTIONS } from "@/content/exercises";
import type { FormState } from "./form";
import { FormMessage, PendingProvider, SubmitButton, useKeepAction } from "./form";
import { Field, cx } from "./ui";
import { GrowingText } from "./growing-text";
import { ExercisePicker } from "./exercise-picker";

type Ex = { name: string; sets: number; reps: string; notes: string };
type Row = Ex & { key: number; otherReps: boolean };

const OTHER = "__other";
const repLabel = (r: string) => (/^\d+(-\d+)?$/.test(r) ? `${r} ${r === "1" ? "rep" : "reps"}` : r);

let nextKey = 0;
const row = (e: Ex): Row => ({ ...e, key: nextKey++, otherReps: !!e.reps && !REP_OPTIONS.includes(e.reps) });

/**
 * Edits a workout (template or a client's plan workout): name, focus, notes and an ordered exercise list.
 * Exercises are chosen from a list, sets and reps from pickers. Pass `days` to also choose which
 * days of the week it's done on (plan workouts only).
 */
export function ExerciseEditor({
  action,
  id,
  name,
  focus,
  notes,
  exercises,
  days,
  yours = [],
  saveLabel = "Save workout",
}: {
  action: (s: FormState, fd: FormData) => Promise<FormState>;
  id: string;
  name: string;
  focus: string;
  notes: string;
  exercises: Ex[];
  days?: number[];
  yours?: string[];
  saveLabel?: string;
}) {
  const { state, onSubmit, pending } = useKeepAction(action);
  const [items, setItems] = useState<Row[]>(() => exercises.map(row));
  const [picking, setPicking] = useState<number | null>(null);
  const customReps = useRef<Map<number, HTMLInputElement>>(new Map());
  const set = (i: number, p: Partial<Row>) => setItems((xs) => xs.map((x, j) => (j === i ? { ...x, ...p } : x)));
  const move = (i: number, d: -1 | 1) =>
    setItems((xs) => {
      const j = i + d;
      if (j < 0 || j >= xs.length) return xs;
      const c = [...xs];
      [c[i], c[j]] = [c[j], c[i]];
      return c;
    });
  const add = () => {
    setItems((xs) => [...xs, row({ name: "", sets: 3, reps: "8-10", notes: "" })]);
    setPicking(items.length);
  };
  const unnamed = items.filter((x) => !x.name.trim()).length;
  const payload = items.filter((x) => x.name.trim()).map(({ name, sets, reps, notes }) => ({ name, sets, reps, notes }));

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <PendingProvider pending={pending}>
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="exercises" value={JSON.stringify(payload)} />
        <Field label="Workout name">
          <GrowingText className="field" name="name" defaultValue={name} placeholder="e.g. Push" required />
        </Field>
        <Field label="Focus (shown under the name)">
          <GrowingText className="field" name="focus" defaultValue={focus} placeholder="e.g. Chest, shoulders, triceps" maxLength={120} />
        </Field>
        {days && (
          <fieldset>
            <legend className="label">Days of the week</legend>
            <p className="-mt-1 mb-2 text-xs text-faint">Tap every day it&apos;s done on. Leave all off to make it optional (any day).</p>
            <div className="grid grid-cols-7 gap-1.5">
              {[1, 2, 3, 4, 5, 6, 7].map((d) => (
                <label
                  key={d}
                  className={cx(
                    "press flex min-h-12 cursor-pointer flex-col items-center justify-center rounded-xl border border-line bg-ink text-center",
                    "has-checked:border-gold has-checked:bg-gold has-checked:text-ink has-focus-visible:outline-2 has-focus-visible:outline-gold",
                  )}
                >
                  <input type="checkbox" name="days" value={d} defaultChecked={days.includes(d)} className="sr-only" aria-label={`Day ${d}`} />
                  <span className="text-xs font-semibold uppercase tracking-wider opacity-70">Day</span>
                  <span className="font-display text-lg leading-none">{d}</span>
                </label>
              ))}
            </div>
          </fieldset>
        )}
        <Field label="Workout notes (warm-up, rest times, focus)">
          <textarea className="field min-h-20" name="notes" defaultValue={notes} />
        </Field>

        <ol className="space-y-3">
          {items.map((x, i) => (
            <li key={x.key} className="rounded-xl border border-line/70 bg-char-2 p-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="font-display text-lg text-gold">{i + 1}</span>
                <div className="flex gap-1">
                  <button type="button" onClick={() => move(i, -1)} className="min-h-11 min-w-11 rounded-lg text-mute" aria-label={`Move exercise ${i + 1} up`}>↑</button>
                  <button type="button" onClick={() => move(i, 1)} className="min-h-11 min-w-11 rounded-lg text-mute" aria-label={`Move exercise ${i + 1} down`}>↓</button>
                  <button type="button" onClick={() => setItems((xs) => xs.filter((_, j) => j !== i))} className="min-h-11 rounded-lg px-2.5 text-sm text-warn">
                    Remove
                  </button>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPicking(i)}
                className={cx("field press flex min-h-12 items-center justify-between gap-3 text-left", !x.name && "border-gold/60 text-gold")}
              >
                {/* Read out as "Exercise 1: Back Squat, Change": the words on the button, plus which exercise it is. */}
                <span className="min-w-0 [overflow-wrap:anywhere]">
                  <span className="sr-only">Exercise {i + 1}: </span>
                  {x.name || "Choose exercise"}
                </span>
                {x.name ? (
                  <span className="shrink-0 text-sm text-gold">
                    <span className="sr-only">, </span>Change
                  </span>
                ) : (
                  <span className="shrink-0 text-sm text-gold" aria-hidden>
                    ▾
                  </span>
                )}
              </button>
              <div className="mt-2 grid grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] gap-2">
                <select
                  className="field tabular"
                  aria-label={`Sets for exercise ${i + 1}`}
                  value={x.sets}
                  onChange={(e) => set(i, { sets: Number(e.target.value) })}
                >
                  {[...new Set([...SET_OPTIONS, x.sets])].sort((a, b) => a - b).map((n) => (
                    <option key={n} value={n}>
                      {n} {n === 1 ? "set" : "sets"}
                    </option>
                  ))}
                </select>
                <select
                  className="field tabular"
                  aria-label={`Reps for exercise ${i + 1}`}
                  value={x.otherReps ? OTHER : x.reps}
                  onChange={(e) => {
                    if (e.target.value === OTHER) {
                      set(i, { otherReps: true });
                      requestAnimationFrame(() => customReps.current.get(x.key)?.focus());
                    } else set(i, { otherReps: false, reps: e.target.value });
                  }}
                >
                  {REP_GROUPS.map((g) => (
                    <optgroup key={g.label} label={g.label}>
                      {g.options.map((r) => (
                        <option key={r} value={r}>
                          {repLabel(r)}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                  <option value={OTHER}>Other (type it)…</option>
                </select>
              </div>
              {x.otherReps && (
                <input
                  ref={(el) => {
                    if (el) customReps.current.set(x.key, el);
                    else customReps.current.delete(x.key);
                  }}
                  className="field mt-2"
                  placeholder="Reps, e.g. 5/3/1 or 12 each side"
                  aria-label={`Reps for exercise ${i + 1}, typed`}
                  maxLength={30}
                  value={x.reps}
                  onChange={(e) => set(i, { reps: e.target.value })}
                />
              )}
              <textarea
                className="field mt-2 min-h-12 text-sm"
                placeholder="Coaching notes (tempo, cues, rest)"
                aria-label={`Coaching notes for exercise ${i + 1}`}
                value={x.notes}
                onChange={(e) => set(i, { notes: e.target.value })}
              />
            </li>
          ))}
        </ol>
        <button type="button" onClick={add} className="min-h-11 font-semibold text-gold">
          + Add exercise
        </button>
        {unnamed > 0 && (
          <p className="text-sm text-warn" role="status">
            {unnamed === 1 ? "One exercise has" : `${unnamed} exercises have`} no name yet and won&apos;t be saved. Choose it, or remove it.
          </p>
        )}
        <FormMessage state={state} />
        <SubmitButton className="w-full">{saveLabel}</SubmitButton>
      </PendingProvider>
      <ExercisePicker
        open={picking !== null}
        current={picking !== null ? (items[picking]?.name ?? "") : ""}
        yours={yours}
        onPick={(n) => picking !== null && set(picking, { name: n })}
        onClose={() => setPicking(null)}
      />
    </form>
  );
}
