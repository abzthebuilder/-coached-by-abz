"use client";
import { useEffect, useRef, useState, type Ref } from "react";
import { addPhotoFoodsAction } from "@/app/actions/client";
import { FormMessage, PendingProvider, SubmitButton, useKeepAction } from "@/components/form";
import { cx } from "@/components/ui";
import type { FoodHit, MealKey, Per100 } from "@/lib/food-math";
import { photoNutrition, sumNutrition, type Confidence, type PhotoItem, type PhotoNutrients } from "@/lib/food-photo";

type Extras = Pick<PhotoNutrients, "fibreG" | "sugarG" | "satFatG" | "saltG">;
type Item = {
  id: string;
  name: string;
  ref: string | null;
  unit: "g" | "ml";
  grams: string;
  confidence: Confidence | null; // null once the client has swapped in a food from search
  per100: Per100;
  extras: Extras | null;
};
type Analysis = { status: "ok"; items: PhotoItem[]; note: string | null } | { status: "not_food"; note: string | null } | { status: "error"; message: string };

const n0 = (v: number) => Math.round(v).toLocaleString("en-GB");
const n1 = (v: number) => (Math.round(v * 10) / 10).toLocaleString("en-GB");
const amountOf = (s: string) => {
  const n = Number(s.replace(",", "."));
  return Number.isFinite(n) && n > 0 ? n : 0;
};
const full = (p: Per100, e: Extras | null): PhotoNutrients => ({ ...p, ...(e ?? { fibreG: 0, sugarG: 0, satFatG: 0, saltG: 0 }) });

/** Shrinks a photo to at most 1280 px on its longest side and re-saves it as JPEG (which also drops location data). */
async function shrink(file: File): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const scale = Math.min(1, 1280 / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
    return await new Promise((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error("encode"))), "image/jpeg", 0.85));
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function PhotoLog({ day, meal, mealName, onDone }: { day: string; meal: MealKey; mealName: string; onDone: () => void }) {
  const [photo, setPhoto] = useState<{ blob: Blob; url: string } | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [items, setItems] = useState<Item[] | null>(null);
  const [aiNote, setAiNote] = useState<string | null>(null);
  const resultsRef = useRef<HTMLDivElement>(null);

  useEffect(() => () => (photo ? URL.revokeObjectURL(photo.url) : undefined), [photo]);

  async function pick(file: File | undefined) {
    if (!file) return;
    setError("");
    setItems(null);
    setAiNote(null);
    try {
      const blob = await shrink(file);
      setPhoto({ blob, url: URL.createObjectURL(blob) });
    } catch {
      setError("That photo couldn't be opened. Try taking it again.");
    }
  }

  async function analyse() {
    if (!photo || busy) return;
    setBusy(true);
    setError("");
    try {
      const fd = new FormData();
      fd.append("photo", photo.blob, "meal.jpg");
      fd.append("note", note);
      const res = await fetch("/api/food/photo", { method: "POST", body: fd });
      const data = (await res.json()) as Analysis;
      if (data.status === "ok") {
        setItems(
          data.items.map((it) => ({
            id: it.id,
            name: it.name,
            ref: it.ref,
            unit: it.unit,
            grams: String(it.grams),
            confidence: it.confidence,
            per100: { kcal: it.per100.kcal, proteinG: it.per100.proteinG, carbsG: it.per100.carbsG, fatG: it.per100.fatG },
            extras: { fibreG: it.per100.fibreG, sugarG: it.per100.sugarG, satFatG: it.per100.satFatG, saltG: it.per100.saltG },
          })),
        );
        setAiNote(data.note);
        requestAnimationFrame(() => resultsRef.current?.focus());
      } else if (data.status === "not_food") {
        setError(data.note ? `No food found in that photo. ${data.note}` : "No food found in that photo. Try again with the food in the middle of the shot.");
      } else {
        setError(data.message);
      }
    } catch {
      setError("Couldn't send the photo. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  function reset() {
    setPhoto(null);
    setItems(null);
    setAiNote(null);
    setError("");
  }

  const update = (id: string, patch: Partial<Item>) => setItems((list) => list?.map((it) => (it.id === id ? { ...it, ...patch } : it)) ?? null);
  const remove = (id: string) => setItems((list) => list?.filter((it) => it.id !== id) ?? null);

  if (!photo)
    return (
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-2">
          <PhotoButton label="Take a photo" capture onFile={pick} primary />
          <PhotoButton label="Choose a photo" onFile={pick} />
        </div>
        {error && (
          <p role="alert" className="rounded-xl bg-warn/10 p-3 text-sm text-warn">
            {error}
          </p>
        )}
        <div className="rounded-xl border border-line/70 p-3 text-sm text-mute">
          <p className="font-semibold text-bone">For the best estimate</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-5">
            <li>Get the whole plate in, shot from above.</li>
            <li>Use good light, and keep a fork or your hand in the shot for scale.</li>
            <li>Photograph a packet&apos;s nutrition label if you have one.</li>
          </ul>
          <p className="mt-2 text-xs text-faint">
            Your photo is sent to Claude, an AI from Anthropic, to work out the food. It isn&apos;t stored.{" "}
            <a href="/privacy" className="underline">
              Privacy
            </a>
          </p>
        </div>
      </div>
    );

  return (
    <div className="space-y-4">
      <div className="relative overflow-hidden rounded-2xl bg-black">
        {/* eslint-disable-next-line @next/next/no-img-element -- a local preview of the photo just taken */}
        <img src={photo.url} alt="Your food photo" className={cx("mx-auto max-h-72 w-full object-contain", busy && "opacity-50")} />
        {busy && (
          <div role="status" className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/40 p-4 text-center">
            <span className="h-8 w-8 animate-spin rounded-full border-2 border-gold border-t-transparent motion-reduce:animate-none" aria-hidden />
            <span className="font-semibold">Looking at your food…</span>
            <span className="text-xs text-mute">This usually takes 10 to 20 seconds.</span>
          </div>
        )}
      </div>

      {error && (
        <p role="alert" className="rounded-xl bg-warn/10 p-3 text-sm text-warn">
          {error}
        </p>
      )}

      {!items && (
        <div className="space-y-3">
          <label className="block">
            <span className="label">Anything the photo won&apos;t show? (optional)</span>
            <input
              className="field"
              value={note}
              maxLength={200}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. cooked in 1 tbsp olive oil"
              disabled={busy}
            />
          </label>
          <div className="grid grid-cols-[1fr_auto] gap-2">
            <button type="button" onClick={analyse} disabled={busy} className="min-h-12 rounded-xl bg-gold px-4 font-semibold text-ink disabled:opacity-60">
              {busy ? "Working it out…" : "Work out the food"}
            </button>
            <button type="button" onClick={reset} disabled={busy} className="min-h-12 rounded-xl border border-line px-4 font-semibold disabled:opacity-60">
              Retake
            </button>
          </div>
        </div>
      )}

      {items && (
        <Results
          ref={resultsRef}
          items={items}
          aiNote={aiNote}
          day={day}
          meal={meal}
          mealName={mealName}
          onUpdate={update}
          onRemove={remove}
          onRetake={reset}
          onDone={onDone}
        />
      )}
    </div>
  );
}

function PhotoButton({ label, capture, primary, onFile }: { label: string; capture?: boolean; primary?: boolean; onFile: (f: File | undefined) => void }) {
  return (
    <label
      className={cx(
        "flex min-h-28 cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border p-3 text-center font-semibold focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-gold",
        primary ? "border-gold bg-gold/10 text-gold" : "border-line text-bone",
      )}
    >
      {capture ? (
        <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
          <path d="M4 8h3l2-3h6l2 3h3v11H4z" strokeLinejoin="round" />
          <circle cx="12" cy="13" r="3.5" />
        </svg>
      ) : (
        <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
          <rect x="3.5" y="4.5" width="17" height="15" rx="2" />
          <path d="m4 17 5-5 4 4 3-3 4 4" strokeLinejoin="round" />
          <circle cx="15.5" cy="9" r="1.5" />
        </svg>
      )}
      {label}
      <input
        type="file"
        accept="image/*"
        {...(capture ? { capture: "environment" as const } : {})}
        className="sr-only"
        onChange={(e) => {
          onFile(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
    </label>
  );
}

function Results({
  ref,
  items,
  aiNote,
  day,
  meal,
  mealName,
  onUpdate,
  onRemove,
  onRetake,
  onDone,
}: {
  ref: Ref<HTMLDivElement>;
  items: Item[];
  aiNote: string | null;
  day: string;
  meal: MealKey;
  mealName: string;
  onUpdate: (id: string, patch: Partial<Item>) => void;
  onRemove: (id: string) => void;
  onRetake: () => void;
  onDone: () => void;
}) {
  const { state, onSubmit, pending } = useKeepAction(addPhotoFoodsAction);
  useEffect(() => {
    if (state?.ok) onDone();
  }, [state, onDone]);
  const total = sumNutrition(items.map((it) => photoNutrition(full(it.per100, null), amountOf(it.grams))));
  const payload = JSON.stringify(
    items.map((it) => ({ name: it.name, ref: it.ref, unit: it.unit, amount: amountOf(it.grams), per100: it.per100 })),
  );

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <PendingProvider pending={pending}>
        <div ref={ref} tabIndex={-1} className="outline-none">
          <h2 className="font-display text-2xl uppercase leading-tight">
            {items.length === 1 ? "Found 1 food" : items.length ? `Found ${items.length} foods` : "Nothing left to add"}
          </h2>
          <p className="mt-1 text-sm text-mute">These are estimates from your photo. Check each amount and change it if you know better.</p>
          {aiNote && <p className="mt-2 rounded-xl bg-gold/10 p-3 text-sm text-gold">{aiNote}</p>}
        </div>

        <ul className="space-y-3">
          {items.map((it) => (
            <ItemCard key={it.id} item={it} onUpdate={(p) => onUpdate(it.id, p)} onRemove={() => onRemove(it.id)} />
          ))}
        </ul>

        {items.length > 0 && (
          <div className="rounded-2xl border border-gold/50 bg-gold/5 p-3">
            <div className="flex items-baseline justify-between gap-3">
              <span className="font-semibold">Total</span>
              <span>
                <span className="font-display tabular text-2xl">{n0(total.kcal)}</span> <span className="text-xs text-mute">kcal</span>
              </span>
            </div>
            <p className="mt-1 text-sm tabular text-mute">
              Protein {n1(total.proteinG)}g · Carbs {n1(total.carbsG)}g · Fat {n1(total.fatG)}g
            </p>
          </div>
        )}

        <input type="hidden" name="day" value={day} />
        <input type="hidden" name="meal" value={meal} />
        <input type="hidden" name="items" value={payload} />
        <FormMessage state={state} />
        {items.length > 0 && (
          <SubmitButton className="w-full" pendingText="Adding…">
            {items.length === 1 ? `Add to ${mealName}` : `Add ${items.length} foods to ${mealName}`}
          </SubmitButton>
        )}
        <button type="button" onClick={onRetake} className="min-h-11 w-full text-sm text-mute">
          Take another photo
        </button>
      </PendingProvider>
    </form>
  );
}

function ItemCard({ item, onUpdate, onRemove }: { item: Item; onUpdate: (p: Partial<Item>) => void; onRemove: () => void }) {
  const [swapping, setSwapping] = useState(false);
  const amount = amountOf(item.grams);
  const n = photoNutrition(full(item.per100, item.extras), amount);
  const step = amount >= 50 ? 10 : 5;
  const nudge = (d: number) => onUpdate({ grams: String(Math.max(1, Math.min(2000, Math.round(amount + d)))) });
  const label = `${item.name}, amount in ${item.unit === "ml" ? "millilitres" : "grams"}`;

  return (
    <li className="rounded-2xl border border-line/70 bg-char p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="font-semibold leading-snug">{item.name}</h3>
          <div className="mt-1 flex flex-wrap gap-1.5 text-[11px]">
            {item.ref ? <span className="text-faint">{item.ref.startsWith("b:") ? "Common food" : "From search"}</span> : <span className="text-faint">Estimated values</span>}
            {item.confidence === "low" && <span className="rounded-full bg-warn/15 px-2 font-semibold text-warn">Not sure. Check this</span>}
          </div>
        </div>
        <button type="button" onClick={onRemove} className="-mr-1 -mt-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-mute" aria-label={`Remove ${item.name}`}>
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
            <path d="M6 6l12 12M18 6 6 18" strokeLinecap="round" />
          </svg>
        </button>
      </div>

      <div className="mt-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => nudge(-step)} className="h-11 w-10 rounded-lg border border-line text-lg" aria-label={`${step} ${item.unit} less ${item.name}`}>
            −
          </button>
          <div className="unit-box h-11 w-24 px-2">
            <input
              className="inner-input w-full min-w-0 bg-transparent text-right font-display text-xl tabular"
              inputMode="decimal"
              value={item.grams}
              onChange={(e) => onUpdate({ grams: e.target.value.replace(/[^\d.,]/g, "").slice(0, 6) })}
              aria-label={label}
            />
            <span className="pl-1 text-sm text-mute">{item.unit}</span>
          </div>
          <button type="button" onClick={() => nudge(step)} className="h-11 w-10 rounded-lg border border-line text-lg" aria-label={`${step} ${item.unit} more ${item.name}`}>
            +
          </button>
        </div>
        <div className="text-right" aria-live="polite">
          <span className="font-display tabular text-2xl leading-none">{n0(n.kcal)}</span>
          <span className="block text-[11px] text-mute">kcal</span>
        </div>
      </div>

      <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
        {(
          [
            ["Protein", n.proteinG],
            ["Carbs", n.carbsG],
            ["Fat", n.fatG],
          ] as const
        ).map(([l, v]) => (
          <div key={l} className="rounded-xl bg-char-2 p-2">
            <dt className="text-[11px] text-mute">{l}</dt>
            <dd className="font-display tabular text-lg">{n1(v)}g</dd>
          </div>
        ))}
      </dl>
      {item.extras && (
        <dl className="mt-2 grid grid-cols-4 gap-1 text-center text-xs">
          {(
            [
              ["Fibre", `${n1(n.fibreG)}g`],
              ["Sugars", `${n1(n.sugarG)}g`],
              ["Sat fat", `${n1(n.satFatG)}g`],
              ["Salt", `${n.saltG.toLocaleString("en-GB", { maximumFractionDigits: 2 })}g`],
            ] as const
          ).map(([l, v]) => (
            <div key={l}>
              <dt className="text-[11px] text-faint">{l}</dt>
              <dd className="tabular">{v}</dd>
            </div>
          ))}
        </dl>
      )}
      <p className="mt-2 text-[11px] tabular text-faint">
        Per 100 {item.unit}: {n0(item.per100.kcal)} kcal · P {n1(item.per100.proteinG)}g · C {n1(item.per100.carbsG)}g · F {n1(item.per100.fatG)}g
      </p>

      {swapping ? (
        <SwapSearch
          initial={item.name}
          onCancel={() => setSwapping(false)}
          onPick={(h) => {
            onUpdate({ name: h.name, ref: h.ref, unit: h.unit, confidence: null, extras: null, per100: { kcal: h.kcal, proteinG: h.proteinG, carbsG: h.carbsG, fatG: h.fatG } });
            setSwapping(false);
          }}
        />
      ) : (
        <button type="button" onClick={() => setSwapping(true)} className="mt-1 min-h-11 text-sm text-gold underline-offset-4 hover:underline">
          Wrong food? Swap it
        </button>
      )}
    </li>
  );
}

function SwapSearch({ initial, onPick, onCancel }: { initial: string; onPick: (h: FoodHit) => void; onCancel: () => void }) {
  const [q, setQ] = useState(initial);
  const [hits, setHits] = useState<FoodHit[] | null>(null);
  const [msg, setMsg] = useState("");
  const [loading, setLoading] = useState(false);

  async function find(e?: { preventDefault(): void }) {
    e?.preventDefault();
    if (!q.trim()) return;
    setLoading(true);
    setMsg("");
    try {
      const res = await fetch(`/api/food/search?q=${encodeURIComponent(q.trim())}`);
      const data = (await res.json()) as { hits: FoodHit[] };
      setHits(data.hits.slice(0, 6));
      if (!data.hits.length) setMsg("Nothing found. Try fewer words.");
    } catch {
      setMsg("Search didn't work. Check your connection.");
    } finally {
      setLoading(false);
    }
  }

  // Product search results are summaries, so load the full record before using its numbers.
  async function choose(h: FoodHit) {
    if (h.source !== "off") return onPick(h);
    try {
      const res = await fetch(`/api/food/barcode/${h.ref.slice(2)}`);
      const data = (await res.json()) as { hit?: FoodHit };
      onPick(data.hit ?? h);
    } catch {
      onPick(h);
    }
  }

  // Search straight away with the name the photo gave.
  useEffect(() => {
    find();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="mt-2 space-y-2 rounded-xl bg-char-2 p-2">
      <div className="flex gap-2" role="search">
        <input
          className="field"
          type="search"
          enterKeyHint="search"
          aria-label="Search for the right food"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") find(e);
          }}
        />
        <button type="button" onClick={() => find()} disabled={loading} className="min-h-12 shrink-0 rounded-xl border border-line px-3 text-sm font-semibold">
          {loading ? "…" : "Find"}
        </button>
      </div>
      {msg && <p className="px-1 text-sm text-mute">{msg}</p>}
      {hits && hits.length > 0 && (
        <ul className="divide-y divide-line/60 rounded-xl border border-line/70 bg-char">
          {hits.map((h) => (
            <li key={h.ref}>
              <button type="button" onClick={() => choose(h)} className="flex min-h-12 w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm">
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{h.name}</span>
                  {h.brand && <span className="block truncate text-xs text-mute">{h.brand}</span>}
                </span>
                <span className="shrink-0 text-xs tabular text-mute">
                  {n0(h.kcal)} kcal / 100 {h.unit}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <button type="button" onClick={onCancel} className="min-h-11 px-1 text-sm text-mute">
        Keep the photo&apos;s guess
      </button>
    </div>
  );
}
