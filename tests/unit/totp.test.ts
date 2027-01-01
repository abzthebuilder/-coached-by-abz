import { describe, expect, it } from "vitest";
import { base32Decode, base32Encode, checkTotp, hotp, newBackupCodes, newTotpSecret, normaliseBackupCode, otpauthUrl, totpCode } from "../../src/lib/totp";

// The test secret from RFC 6238 (SHA-1): the ASCII bytes "12345678901234567890".
const RFC = base32Encode(Buffer.from("12345678901234567890"));

describe("two-step login codes", () => {
  it("base32 round-trips and ignores spaces, case and padding", () => {
    expect(RFC).toBe("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ");
    expect(base32Decode("gezd gnbv gy3t qojq gezd gnbv gy3t qojq==").toString()).toBe("12345678901234567890");
    const s = newTotpSecret();
    expect(s).toMatch(/^[A-Z2-7]{32}$/);
    expect(base32Encode(base32Decode(s))).toBe(s);
  });

  it("matches the RFC 4226 and RFC 6238 published test values", () => {
    expect([0, 1, 2, 9].map((c) => hotp(RFC, c))).toEqual(["755224", "287082", "359152", "520489"]);
    const cases: [number, string][] = [
      [59, "94287082"],
      [1111111109, "07081804"],
      [1111111111, "14050471"],
      [1234567890, "89005924"],
      [2000000000, "69279037"],
      [20000000000, "65353130"],
    ];
    for (const [t, code] of cases) expect(totpCode(RFC, t * 1000, 8)).toBe(code);
  });

  it("accepts the current code and one step either side, but not older, and never the same code twice", () => {
    const now = 1_767_000_000_000;
    const step = Math.floor(now / 30000);
    expect(checkTotp(RFC, totpCode(RFC, now), now)).toBe(step);
    expect(checkTotp(RFC, totpCode(RFC, now - 30000), now)).toBe(step - 1);
    expect(checkTotp(RFC, totpCode(RFC, now + 30000), now)).toBe(step + 1);
    expect(checkTotp(RFC, totpCode(RFC, now - 90000), now)).toBeNull();
    expect(checkTotp(RFC, totpCode(RFC, now), now, step)).toBeNull(); // already used
    expect(checkTotp(RFC, "12345", now)).toBeNull();
    expect(checkTotp(RFC, "abcdef", now)).toBeNull();
    expect(checkTotp(RFC, totpCode(RFC, now).replace(/^(\d{3})/, "$1 "), now)).toBe(step); // "123 456" is fine
  });

  it("makes an otpauth link apps understand", () => {
    expect(otpauthUrl("ABC", "coach@example.com")).toBe(
      "otpauth://totp/Coached%20by%20ABZ%3Acoach%40example.com?secret=ABC&issuer=Coached%20by%20ABZ&algorithm=SHA1&digits=6&period=30",
    );
  });

  it("makes readable, unique backup codes", () => {
    const codes = newBackupCodes();
    expect(codes).toHaveLength(8);
    expect(new Set(codes).size).toBe(8);
    for (const c of codes) expect(c).toMatch(/^[a-hj-km-np-z2-9]{5}-[a-hj-km-np-z2-9]{5}$/);
    expect(normaliseBackupCode(" ABCDE-fghjk ")).toBe("abcdefghjk");
  });
});

import { checkTotp as check2, hotp as hotp2, totpStep as step2 } from "../../src/lib/totp";
describe("app codes are forgiving about spaces and dashes", () => {
  it("accepts 123 456, 123-456 and pasted spaces", () => {
    const secret = "JBSWY3DPEHPK3PXP";
    const now = Date.UTC(2026, 11, 30, 12, 0, 0);
    const code = hotp2(secret, step2(now));
    for (const typed of [code, `${code.slice(0, 3)} ${code.slice(3)}`, `${code.slice(0, 3)}-${code.slice(3)}`, ` ${code} `]) expect(check2(secret, typed, now)).not.toBeNull();
    expect(check2(secret, `${code.slice(0, 5)}`, now)).toBeNull();
    expect(check2(secret, `${code}1`, now)).toBeNull();
  });
});
