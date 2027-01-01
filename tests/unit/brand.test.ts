import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { GOLD, goldA } from "@/lib/brand";

const css = readFileSync(path.join(process.cwd(), "src/app/globals.css"), "utf8");
const token = (name: string) => css.match(new RegExp(`--color-${name}:\\s*(#[0-9a-fA-F]{6})`))?.[1]?.toLowerCase();

describe("brand gold", () => {
  it("the images and emails use the same gold as the site", () => {
    expect(token("gold")).toBe(GOLD);
  });
  it("makes see-through gold from the same colour", () => {
    expect(goldA(0.5)).toBe("rgba(201, 164, 79, 0.5)");
  });
  it("the offline page uses the same gold", () => {
    const offline = readFileSync(path.join(process.cwd(), "public/offline.html"), "utf8");
    expect(offline.match(/\.logo span \{ color: (#[0-9a-f]{6})/i)?.[1]?.toLowerCase()).toBe(GOLD);
  });
});
