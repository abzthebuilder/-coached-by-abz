import { describe, expect, it } from "vitest";
import { isBot, normalisePath, sourceOf } from "../../src/lib/stats-rules";

describe("visitor stats rules", () => {
  it("only counts the public pages, without query strings", () => {
    expect(normalisePath("/")).toBe("/");
    expect(normalisePath("/apply/")).toBe("/apply");
    expect(normalisePath("/apply?utm_source=ig#form")).toBe("/apply");
    expect(normalisePath("/coach")).toBeNull();
    expect(normalisePath("/app/messages")).toBeNull();
    expect(normalisePath("/wp-admin")).toBeNull();
    expect(normalisePath(42)).toBeNull();
    expect(normalisePath("/" + "a".repeat(300))).toBeNull();
  });

  it("works out where a visit came from", () => {
    const own = "coachedbyabz.com";
    expect(sourceOf("https://l.instagram.com/?u=https%3A%2F%2Fcoachedbyabz.com", own)).toBe("instagram");
    expect(sourceOf("https://www.google.co.uk/", own)).toBe("google");
    expect(sourceOf("https://www.tiktok.com/", own)).toBe("tiktok");
    expect(sourceOf("https://lm.facebook.com/", own)).toBe("facebook");
    expect(sourceOf("https://t.co/abc", own)).toBe("x");
    expect(sourceOf("https://linktr.ee/abz", own)).toBe("linktree");
    expect(sourceOf("https://some-blog.example/", own)).toBe("other");
    expect(sourceOf("", own)).toBe("direct");
    expect(sourceOf("not a url", own)).toBe("direct");
    expect(sourceOf("https://coachedbyabz.com/coaching", own)).toBeNull(); // moving around our own site
    expect(sourceOf("https://www.coachedbyabz.com/", "www.coachedbyabz.com")).toBeNull();
    expect(sourceOf("https://notgoogle.example/", own)).toBe("other");
  });

  it("ignores bots and scripts but counts real browsers", () => {
    const iphone = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1";
    const insta = iphone.replace("Safari/604.1", "Instagram 360.0.0.0 (iPhone15,2; iOS 18_2; en_GB)");
    expect(isBot(iphone)).toBe(false);
    expect(isBot(insta)).toBe(false);
    expect(isBot("Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)")).toBe(true);
    expect(isBot("facebookexternalhit/1.1")).toBe(true);
    expect(isBot("Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/131.0 Safari/537.36")).toBe(true);
    expect(isBot("curl/8.5.0")).toBe(true);
    expect(isBot(null)).toBe(true);
  });
});

import { parseSteps } from "../../src/lib/steps-input";
describe("steps from an Apple Shortcut", () => {
  it("reads the shapes Health values arrive in", () => {
    expect(parseSteps(8421)).toBe(8421);
    expect(parseSteps("8421")).toBe(8421);
    expect(parseSteps("8,421")).toBe(8421);
    expect(parseSteps("8 421 steps")).toBe(8421);
    expect(parseSteps("8421.0")).toBe(8421);
    expect(parseSteps("12,345.6")).toBe(12345);
    expect(parseSteps(" 0 ")).toBe(0);
    expect(parseSteps("120\n340\n41")).toBe(501); // samples not grouped by day: added up
    expect(parseSteps(["8000", "421"])).toBe(8421);
  });
  it("refuses anything else", () => {
    for (const bad of ["", "abc", "-5", "8421 calories", "1e9", "200000", 200000, -1, NaN, null, undefined, {}, ["1", "x"]]) expect(parseSteps(bad)).toBeNull();
  });
});

import { summarise } from "../../src/components/daily-bars";
describe("visitor chart summary", () => {
  const days = (views: number[]) => views.map((v, i) => ({ day: `2026-12-${String(i + 1).padStart(2, "0")}`, views: v }));
  it("names the busiest day and compares this week with last week", () => {
    const s = summarise(days([10, 10, 10, 10, 10, 10, 10, 5, 5, 5, 4000, 5, 5, 5]));
    expect(s).toBe("Busiest day: Fri 11 Dec, 4,000 views. Last 7 days: 4,030 views, 58× the week before.");
    expect(summarise(days([2, 2, 2, 2, 2, 2, 2, 1, 1, 1, 1, 1, 1, 1]))).toMatch(/down 50% on the week before\.$/);
    expect(summarise(days([2, 2, 2, 2, 2, 2, 2, 3, 3, 3, 3, 3, 3, 3]))).toMatch(/up 50% on the week before\.$/);
    expect(summarise(days([0, 0, 0, 0, 0, 0, 0, 3, 0, 0, 0, 0, 0, 0]))).toBe("Busiest day: Tue 8 Dec, 3 views. Last 7 days: 3 views.");
    expect(summarise(days([0, 0, 0]))).toBe("");
  });
});
