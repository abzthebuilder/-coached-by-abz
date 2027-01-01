import { describe, expect, it } from "vitest";
import { CLIENT_SECTIONS, slideDirection } from "@/lib/slide";

const dir = (from: string, to: string) => slideDirection(CLIENT_SECTIONS, from, to);

describe("client app slide direction", () => {
  it("follows the tab order", () => {
    expect(dir("/app", "/app/training")).toBe("forward");
    expect(dir("/app/check-ins", "/app")).toBe("back");
    expect(dir("/app/progress", "/app/nutrition")).toBe("back");
    expect(dir("/app/nutrition", "/app/account")).toBe("forward");
  });
  it("goes forward into a page and back out of it", () => {
    expect(dir("/app/check-ins", "/app/check-ins/abc")).toBe("forward");
    expect(dir("/app/check-ins/abc", "/app/check-ins")).toBe("back");
    expect(dir("/app/training/log/xyz", "/app/training")).toBe("back");
    expect(dir("/app/nutrition/add", "/app/nutrition")).toBe("back");
  });
  it("uses the section a deep page belongs to", () => {
    expect(dir("/app/training/log/xyz", "/app/check-ins/new")).toBe("forward");
    expect(dir("/app/check-ins/new", "/app")).toBe("back");
    expect(dir("/app", "/app/training/log/custom")).toBe("forward");
  });
  it("defaults to forward for pages outside the list", () => {
    expect(dir("/app", "/app/share/week")).toBe("forward");
    expect(dir("/app/account", "/login")).toBe("forward");
  });
});
