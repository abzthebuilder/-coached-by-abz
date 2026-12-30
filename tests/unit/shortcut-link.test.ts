import { describe, expect, it } from "vitest";
import { parseShortcutLink } from "@/lib/shortcut-link";

const ID = "0123456789abcdef0123456789abcdef";

describe("parseShortcutLink", () => {
  it("accepts iCloud Shortcut links and tidies them", () => {
    expect(parseShortcutLink(`https://www.icloud.com/shortcuts/${ID}`)).toEqual({ ok: true, url: `https://www.icloud.com/shortcuts/${ID}` });
    expect(parseShortcutLink(`  https://icloud.com/shortcuts/${ID.toUpperCase()}/  `)).toEqual({ ok: true, url: `https://www.icloud.com/shortcuts/${ID}` });
    expect(parseShortcutLink(`https://www.icloud.com/shortcuts/${ID}?x=1`)).toEqual({ ok: true, url: `https://www.icloud.com/shortcuts/${ID}` });
  });
  it("treats an empty box as removing it", () => {
    expect(parseShortcutLink("   ")).toEqual({ ok: true, url: null });
  });
  it("refuses anything else", () => {
    for (const bad of [
      "https://www.icloud.com/shortcuts/123",
      `https://evil.example/shortcuts/${ID}`,
      `https://www.icloud.com.evil.example/shortcuts/${ID}`,
      `javascript:alert(1)//icloud.com/shortcuts/${ID}`,
      `https://www.icloud.com/photos/${ID}`,
      "not a link",
    ])
      expect(parseShortcutLink(bad)).toEqual({ ok: false });
  });
});
