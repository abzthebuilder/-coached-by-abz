// Pure helpers for logging food from a photo (shared by the server, the browser and unit tests).
import { BUILTIN_BY_KEY } from "@/content/foods";

/** How many photos one client can have analysed in 24 hours. Keeps the AI cost predictable. */
export const PHOTO_LIMIT_PER_DAY = 30;
/** The most foods we'll show from one photo. */
export const PHOTO_MAX_ITEMS = 10;

export type PhotoNutrients = {
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fibreG: number;
  sugarG: number;
  satFatG: number;
  saltG: number;
};

export type Confidence = "high" | "medium" | "low";

/** One food found in the photo, ready for the client to check. Values are per 100 g (or 100 ml). */
export type PhotoItem = {
  id: string;
  name: string;
  /** "b:<key>" when it is one of the common foods; the diary then uses that food's own numbers. */
  ref: string | null;
  unit: "g" | "ml";
  grams: number;
  confidence: Confidence;
  per100: PhotoNutrients;
};

/** What the model sends back (before any checks). */
export type RawPhotoItem = {
  name: string;
  matchKey: string | null;
  amount: number;
  unit: "g" | "ml";
  confidence: Confidence;
  per100: { kcal: number; protein: number; carbs: number; fat: number; fibre: number; sugar: number; saturatedFat: number; salt: number };
};

const r1 = (n: number) => Math.round(n * 10) / 10;
const clamp = (n: number, lo: number, hi: number) => (Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : lo);

/**
 * Turns the model's answer into items we can show. Matches to common foods use our own
 * calories and macros; anything else keeps the model's estimate, kept within sensible limits.
 */
export function cleanPhotoItems(raw: RawPhotoItem[]): PhotoItem[] {
  const out: PhotoItem[] = [];
  for (const it of raw) {
    const name = String(it.name ?? "").replace(/\s+/g, " ").trim().slice(0, 80);
    if (!name) continue;
    const b = it.matchKey ? BUILTIN_BY_KEY.get(it.matchKey) : undefined;
    const p = it.per100 ?? ({} as RawPhotoItem["per100"]);
    let kcal = clamp(p.kcal, 0, 900);
    let proteinG = clamp(p.protein, 0, 100);
    let carbsG = clamp(p.carbs, 0, 100);
    let fatG = clamp(p.fat, 0, 100);
    if (b) [kcal, proteinG, carbsG, fatG] = [b.kcal, b.p, b.c, b.f];
    const unit = b ? (b.unit ?? "g") : it.unit === "ml" ? "ml" : "g";
    const grams = Math.round(clamp(it.amount, 1, 2000));
    out.push({
      id: `p${out.length}`,
      name: b ? b.name : name,
      ref: b ? `b:${b.key}` : null,
      unit,
      grams,
      confidence: it.confidence === "high" || it.confidence === "low" ? it.confidence : "medium",
      per100: {
        kcal: Math.round(kcal),
        proteinG: r1(proteinG),
        carbsG: r1(carbsG),
        fatG: r1(fatG),
        fibreG: r1(clamp(p.fibre, 0, 100)),
        // Sugar is part of carbs and saturated fat is part of fat, so neither can be bigger.
        sugarG: r1(Math.min(clamp(p.sugar, 0, 100), carbsG)),
        satFatG: r1(Math.min(clamp(p.saturatedFat, 0, 100), fatG)),
        saltG: Math.round(clamp(p.salt, 0, 100) * 100) / 100, // salt is often a fraction of a gram
      },
    });
    if (out.length >= PHOTO_MAX_ITEMS) break;
  }
  return out;
}

/** Nutrition for `amount` grams (or ml) of a photo item. */
export function photoNutrition(per100: PhotoNutrients, amount: number): PhotoNutrients {
  const k = Number.isFinite(amount) && amount > 0 ? amount / 100 : 0;
  return {
    kcal: Math.round(per100.kcal * k),
    proteinG: r1(per100.proteinG * k),
    carbsG: r1(per100.carbsG * k),
    fatG: r1(per100.fatG * k),
    fibreG: r1(per100.fibreG * k),
    sugarG: r1(per100.sugarG * k),
    satFatG: r1(per100.satFatG * k),
    saltG: Math.round(per100.saltG * k * 100) / 100,
  };
}

/** Adds up several items' nutrition. */
export function sumNutrition(list: PhotoNutrients[]): PhotoNutrients {
  const t = { kcal: 0, proteinG: 0, carbsG: 0, fatG: 0, fibreG: 0, sugarG: 0, satFatG: 0, saltG: 0 };
  for (const n of list) for (const k of Object.keys(t) as (keyof PhotoNutrients)[]) t[k] += n[k];
  return {
    kcal: Math.round(t.kcal),
    proteinG: r1(t.proteinG),
    carbsG: r1(t.carbsG),
    fatG: r1(t.fatG),
    fibreG: r1(t.fibreG),
    sugarG: r1(t.sugarG),
    satFatG: r1(t.satFatG),
    saltG: Math.round(t.saltG * 100) / 100,
  };
}

/** True if the bytes start like a JPEG file. */
export function looksLikeJpeg(bytes: Uint8Array): boolean {
  return bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
}
