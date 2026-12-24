import { describe, expect, it } from "vitest";
import { cleanPhotoItems, looksLikeJpeg, photoNutrition, sumNutrition, type RawPhotoItem } from "@/lib/food-photo";

const raw = (over: Partial<RawPhotoItem> = {}): RawPhotoItem => ({
  name: "Porridge oats",
  matchKey: null,
  amount: 40,
  unit: "g",
  confidence: "high",
  per100: { kcal: 370, protein: 12, carbs: 60, fat: 7, fibre: 9, sugar: 1, saturatedFat: 1.3, salt: 0.02 },
  ...over,
});

describe("cleanPhotoItems", () => {
  it("uses the common food's own numbers when the model matches one", () => {
    const [it] = cleanPhotoItems([raw({ matchKey: "oats", name: "Oats" })]);
    expect(it.ref).toBe("b:oats");
    expect(it.name).toBe("Porridge oats");
    expect(it.per100).toMatchObject({ kcal: 374, proteinG: 11, carbsG: 60, fatG: 8, fibreG: 9, saltG: 0.02 });
  });

  it("keeps the estimate when the key isn't one of ours", () => {
    const [it] = cleanPhotoItems([raw({ matchKey: "made-up", name: "Overnight oats" })]);
    expect(it.ref).toBeNull();
    expect(it.name).toBe("Overnight oats");
    expect(it.per100.kcal).toBe(370);
  });

  it("takes the unit from the common food (milk is ml)", () => {
    const [it] = cleanPhotoItems([raw({ matchKey: "milk-semi", unit: "g", amount: 200 })]);
    expect(it.unit).toBe("ml");
  });

  it("keeps values within sensible limits", () => {
    const [it] = cleanPhotoItems([
      raw({ amount: 99999, per100: { kcal: 5000, protein: -3, carbs: 40, fat: 10, fibre: Number.NaN, sugar: 80, saturatedFat: 50, salt: 0.5 } }),
    ]);
    expect(it.grams).toBe(2000);
    expect(it.per100.kcal).toBe(900);
    expect(it.per100.proteinG).toBe(0);
    expect(it.per100.fibreG).toBe(0);
    expect(it.per100.sugarG).toBe(40); // can't be more than the carbs
    expect(it.per100.satFatG).toBe(10); // can't be more than the fat
  });

  it("drops nameless items, caps the list and numbers the ids", () => {
    const list = cleanPhotoItems([raw({ name: "  " }), ...Array.from({ length: 14 }, (_, i) => raw({ name: `Food ${i}` }))]);
    expect(list).toHaveLength(10);
    expect(list[0]).toMatchObject({ id: "p0", name: "Food 0" });
    expect(list[9].id).toBe("p9");
  });
});

describe("photoNutrition", () => {
  const per100 = { kcal: 374, proteinG: 11, carbsG: 60, fatG: 8, fibreG: 9, sugarG: 1.1, satFatG: 1.4, saltG: 0.03 };

  it("scales everything to the amount", () => {
    expect(photoNutrition(per100, 40)).toEqual({ kcal: 150, proteinG: 4.4, carbsG: 24, fatG: 3.2, fibreG: 3.6, sugarG: 0.4, satFatG: 0.6, saltG: 0.01 });
  });

  it("gives zero for a blank or silly amount", () => {
    expect(photoNutrition(per100, 0).kcal).toBe(0);
    expect(photoNutrition(per100, Number.NaN).kcal).toBe(0);
  });

  it("adds items up", () => {
    const t = sumNutrition([photoNutrition(per100, 40), photoNutrition(per100, 60)]);
    expect(t.kcal).toBe(374);
    expect(t.proteinG).toBe(11);
  });
});

describe("looksLikeJpeg", () => {
  it("checks the JPEG signature", () => {
    expect(looksLikeJpeg(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe(true);
    expect(looksLikeJpeg(new Uint8Array([0x89, 0x50, 0x4e, 0x47]))).toBe(false);
  });
});
