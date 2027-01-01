import { describe, expect, it } from "vitest";
import { CLIENT_SECTIONS, COACH_SECTIONS, slideDirection } from "@/lib/slide";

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

const coach = (from: string, to: string) => slideDirection(COACH_SECTIONS, from, to);

describe("coach dashboard slide direction", () => {
  it("follows the tab order", () => {
    expect(coach("/coach", "/coach/leads")).toBe("forward");
    expect(coach("/coach/settings", "/coach/check-ins")).toBe("back");
    expect(coach("/coach/templates", "/coach")).toBe("back");
  });
  it("treats a client's page as part of Clients", () => {
    expect(coach("/coach", "/coach/clients/abc")).toBe("forward");
    expect(coach("/coach/clients/abc", "/coach")).toBe("back");
    expect(coach("/coach/check-ins", "/coach/clients/abc")).toBe("back");
  });
  it("goes forward into an application or template and back out", () => {
    expect(coach("/coach/leads", "/coach/leads/xyz")).toBe("forward");
    expect(coach("/coach/leads/xyz", "/coach/leads")).toBe("back");
    expect(coach("/coach/templates/t1", "/coach/templates")).toBe("back");
  });
  it("puts the menu extras after the tabs", () => {
    expect(coach("/coach/settings", "/coach/messages")).toBe("forward");
    expect(coach("/coach/stats", "/coach/leads")).toBe("back");
  });
});
