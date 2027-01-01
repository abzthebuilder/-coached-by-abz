"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { submitCheckInAction } from "@/app/actions/client";
import { applyCheckInDraft, clearCheckInDraft, loadCheckInDraft, saveCheckInDraft } from "@/lib/checkin-draft";
import { FormMessage, PendingProvider, SubmitButton, useKeepAction } from "./form";
import { Rating } from "./rating";
import { Card, Field } from "./ui";

/** The four required 1–5 ratings, with the short name used in the "you missed…" message. */
const RATINGS = [
  ["sleepQuality", "Sleep quality"],
  ["energy", "Energy"],
  ["trainingRating", "Training"],
  ["nutritionRating", "Nutrition"],
] as const;
type RatingName = (typeof RATINGS)[number][0];
const PICK = "Pick a number from 1 to 5.";

function listNames(names: string[]) {
  return names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

export function CheckInForm({ profileId }: { profileId: string }) {
  const router = useRouter();
  const { state, onSubmit, pending } = useKeepAction(submitCheckInAction);
  const formRef = useRef<HTMLFormElement>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sent = useRef(false);
  const [errors, setErrors] = useState<Partial<Record<RatingName, string>>>({});
  const [restoredFrom, setRestoredFrom] = useState<number | null>(null);

  // Bring back anything they started typing earlier, and keep saving while they type.
  useEffect(() => {
    const form = formRef.current;
    const draft = loadCheckInDraft(profileId);
    if (form && draft) {
      applyCheckInDraft(form, draft);
      setRestoredFrom(draft.savedAt);
    }
    return () => {
      // Leaving the page (e.g. tapping another tab): save straight away rather than waiting.
      if (saveTimer.current) clearTimeout(saveTimer.current);
      if (!sent.current && form) saveCheckInDraft(profileId, form);
    };
  }, [profileId]);

  useEffect(() => {
    if (state?.ok) {
      sent.current = true;
      if (saveTimer.current) clearTimeout(saveTimer.current);
      clearCheckInDraft(profileId);
      router.push("/app/check-ins?sent=1");
    }
  }, [state, router, profileId]);

  const scheduleSave = () => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => formRef.current && saveCheckInDraft(profileId, formRef.current), 400);
  };

  const onChange = (e: FormEvent<HTMLFormElement>) => {
    const t = e.target as HTMLInputElement;
    if (t.type === "radio" && t.name in errors) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[t.name as RatingName];
        return next;
      });
    }
    scheduleSave();
  };

  const submit = (e: FormEvent<HTMLFormElement>) => {
    const form = e.currentTarget;
    saveCheckInDraft(profileId, form); // kept if sending fails; cleared once it's sent
    const fd = new FormData(form);
    const missing = RATINGS.filter(([n]) => !fd.get(n));
    if (missing.length) {
      e.preventDefault();
      setErrors(Object.fromEntries(missing.map(([n]) => [n, PICK])));
      // Take them to the first one they missed, clear of the header and the tab bar.
      const group = form.querySelector<HTMLElement>(`#${missing[0][0]}-group`);
      const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      group?.scrollIntoView({ behavior: smooth ? "smooth" : "auto", block: "center" });
      group?.querySelector("input")?.focus({ preventScroll: true });
      return;
    }
    setErrors({});
    onSubmit(e);
  };

  const startAgain = () => {
    formRef.current?.reset();
    clearCheckInDraft(profileId);
    setErrors({});
    setRestoredFrom(null);
  };

  const missedNames = RATINGS.filter(([n]) => errors[n]).map(([, label]) => label);

  return (
    <form ref={formRef} onSubmit={submit} onChange={onChange} noValidate className="space-y-4">
      <PendingProvider pending={pending}>
        {restoredFrom && (
          <div role="status" className="flex items-center justify-between gap-3 rounded-xl border border-gold/30 bg-gold/10 px-4 py-2.5 text-sm text-bone">
            <span>
              Your unfinished answers from{" "}
              {new Date(restoredFrom).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })} are back.
            </span>
            <button type="button" onClick={startAgain} className="-my-1 min-h-11 shrink-0 px-1 font-semibold text-gold">
              Start again
            </button>
          </div>
        )}
        <Card className="space-y-4">
          <h2 className="font-display text-xl uppercase">Body &amp; recovery</h2>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Body weight (kg)">
              <input className="field tabular" name="bodyWeightKg" inputMode="decimal" placeholder="e.g. 82.4" />
            </Field>
            <Field label="Avg sleep (hours)">
              <input className="field tabular" name="sleepHours" inputMode="decimal" placeholder="e.g. 7" />
            </Field>
          </div>
          <Rating name="sleepQuality" label="Sleep quality" low="Poor" high="Great" error={errors.sleepQuality} />
          <Rating name="energy" label="Energy" low="Drained" high="Full of it" error={errors.energy} />
        </Card>
        <Card className="space-y-4">
          <h2 className="font-display text-xl uppercase">Training</h2>
          <Rating name="trainingRating" label="How did training go?" low="Struggled" high="Smashed it" error={errors.trainingRating} />
          <Field label="Training notes">
            <textarea name="trainingNotes" className="field min-h-20" placeholder="Sessions missed, PBs, anything that hurt…" />
          </Field>
        </Card>
        <Card className="space-y-4">
          <h2 className="font-display text-xl uppercase">Nutrition</h2>
          <Rating name="nutritionRating" label="How did nutrition go?" low="Off track" high="Spot on" error={errors.nutritionRating} />
          <Field label="Nutrition notes">
            <textarea name="nutritionNotes" className="field min-h-20" placeholder="Hunger, cravings, meals out, alcohol…" />
          </Field>
        </Card>
        <Card className="space-y-4">
          <Field label="Wins this period">
            <textarea name="wins" className="field min-h-20" placeholder="Big or small. They all count." />
          </Field>
          <Field label="Struggles">
            <textarea name="struggles" className="field min-h-20" placeholder="What got in the way?" />
          </Field>
          <Field label="Questions for me">
            <textarea name="questions" className="field min-h-16" placeholder="Anything you want me to look at or explain." />
          </Field>
        </Card>
        {missedNames.length > 0 && (
          <p role="alert" className="rounded-lg bg-warn/10 px-3 py-2 text-sm text-warn">
            Pick a number for {listNames(missedNames)} to send your check-in.
          </p>
        )}
        <FormMessage state={state} />
        <SubmitButton pendingText="Sending…" className="w-full">
          Send check-in
        </SubmitButton>
      </PendingProvider>
    </form>
  );
}
