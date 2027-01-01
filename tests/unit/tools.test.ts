import { describe, expect, it } from "vitest";
import { describePlates, platesFor } from "../../src/lib/plates";
import { streak } from "../../src/lib/streak";

describe("platesFor", () => {
  it("loads each side with the heaviest plates first", () => {
    expect(platesFor(100)).toEqual({ perSide: [25, 15], total: 100, exact: true });
    expect(platesFor(102.5)).toEqual({ perSide: [25, 15, 1.25], total: 102.5, exact: true });
    expect(platesFor(60)).toEqual({ perSide: [20], total: 60, exact: true });
  });
  it("handles the bar alone, lighter bars, and weights below the bar", () => {
    expect(platesFor(20)).toEqual({ perSide: [], total: 20, exact: true });
    expect(platesFor(35, 15)).toEqual({ perSide: [10], total: 35, exact: true });
    expect(platesFor(15)).toBeNull();
  });
  it("gives the nearest load below when it can't be made exactly", () => {
    expect(platesFor(101)).toEqual({ perSide: [25, 15], total: 100, exact: false });
  });
  it("describes repeated plates compactly", () => {
    expect(describePlates([25, 25, 25, 2.5])).toBe("3×25 + 2.5");
    expect(describePlates([])).toBe("No plates");
  });
});

describe("streak", () => {
  const days = ["2026-12-25", "2026-12-26", "2026-12-27", "2026-12-28"];
  it("counts back from today when today is done", () => {
    expect(streak([...days, "2026-12-29"], "2026-12-29")).toBe(5);
  });
  it("isn't broken yet when only today is missing", () => {
    expect(streak(days, "2026-12-29")).toBe(4);
  });
  it("is broken by a missed day", () => {
    expect(streak(["2026-12-25", "2026-12-27", "2026-12-28"], "2026-12-29")).toBe(2);
    expect(streak(days, "2026-12-31")).toBe(0);
  });
  it("counts weeks for weekly tasks", () => {
    // Mondays: 14, 21, 28 Dec 2026
    expect(streak(["2026-12-14", "2026-12-21", "2026-12-28"], "2026-12-31", "week")).toBe(3);
    expect(streak(["2026-12-14", "2026-12-21"], "2026-12-31", "week")).toBe(2);
  });
});

import { publicBaseUrl } from "../../src/lib/url";
describe("publicBaseUrl", () => {
  it("ignores a stray line break or slash pasted into the setting", () => {
    const before = process.env.APP_URL;
    process.env.APP_URL = "https://coachedbyabz.com/\n";
    expect(publicBaseUrl()).toBe("https://coachedbyabz.com");
    process.env.APP_URL = " https://coachedbyabz.com ";
    expect(publicBaseUrl()).toBe("https://coachedbyabz.com");
    if (before === undefined) delete process.env.APP_URL;
    else process.env.APP_URL = before;
  });
});

import { sniffAudio } from "../../src/lib/audio-format";
describe("sniffAudio", () => {
  it("recognises iPhone, Chrome and Firefox recordings by their bytes, and nothing else", () => {
    const mp4 = Buffer.concat([Buffer.from([0, 0, 0, 0x20]), Buffer.from("ftypM4A isom")]);
    expect(sniffAudio(mp4)).toEqual({ mime: "audio/mp4", ext: "m4a" });
    expect(sniffAudio(Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 0x9f, 0x42]))).toEqual({ mime: "audio/webm", ext: "webm" });
    expect(sniffAudio(Buffer.from("OggS\0\x02rest"))).toEqual({ mime: "audio/ogg", ext: "ogg" });
    expect(sniffAudio(Buffer.from("<html><script>alert(1)</script>"))).toBeNull();
    expect(sniffAudio(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0]))).toBeNull(); // a JPEG
  });
});
