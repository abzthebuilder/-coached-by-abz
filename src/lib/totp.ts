// Two-step login codes (the 6-digit codes authenticator apps show), per RFC 6238 / RFC 4226.
// Works with iPhone Passwords, Google Authenticator, Microsoft Authenticator, 1Password and others.
import crypto from "node:crypto";

const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
export const TOTP_STEP_SECONDS = 30;

export function base32Encode(buf: Buffer): string {
  let bits = 0;
  let value = 0;
  let out = "";
  for (const byte of buf) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += B32[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += B32[(value << (5 - bits)) & 31];
  return out;
}

export function base32Decode(s: string): Buffer {
  const clean = s.toUpperCase().replace(/[\s=-]/g, "");
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const ch of clean) {
    const i = B32.indexOf(ch);
    if (i < 0) throw new Error("Not base32");
    value = (value << 5) | i;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

/** A new random secret (160 bits), as authenticator apps expect it. */
export function newTotpSecret(): string {
  return base32Encode(crypto.randomBytes(20));
}

export function hotp(secret: string, counter: number, digits = 6): string {
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(counter));
  const h = crypto.createHmac("sha1", base32Decode(secret)).update(msg).digest();
  const offset = h[h.length - 1] & 0xf;
  const n = ((h[offset] & 0x7f) << 24) | (h[offset + 1] << 16) | (h[offset + 2] << 8) | h[offset + 3];
  return String(n % 10 ** digits).padStart(digits, "0");
}

export const totpStep = (now: Date | number = Date.now()) => Math.floor(Number(now) / 1000 / TOTP_STEP_SECONDS);

export function totpCode(secret: string, now: Date | number = Date.now(), digits = 6): string {
  return hotp(secret, totpStep(now), digits);
}

const same = (a: string, b: string) => a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));

/**
 * Checks a 6-digit code. Allows one step either side for a phone clock that's slightly out.
 * Returns the step it matched (save it, so the same code can't be used again), or null.
 */
export function checkTotp(secret: string, code: string, now: Date | number = Date.now(), lastStep: number | null = null): number | null {
  const c = code.replace(/[\s.\-–]/g, ""); // "123 456", "123-456" and pasted spaces are all fine
  if (!/^\d{6}$/.test(c)) return null;
  const t = totpStep(now);
  for (const step of [t, t - 1, t + 1]) {
    if (lastStep !== null && step <= lastStep) continue;
    if (same(hotp(secret, step), c)) return step;
  }
  return null;
}

/** The link that adds the account to an authenticator app (also what the QR code holds). */
export function otpauthUrl(secret: string, account: string, issuer = "Coached by ABZ"): string {
  const label = encodeURIComponent(`${issuer}:${account}`);
  return `otpauth://totp/${label}?secret=${secret}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=6&period=${TOTP_STEP_SECONDS}`;
}

// Backup codes: no 0/o, 1/l/i, so they're easy to read and type.
const BACKUP_CHARS = "abcdefghjkmnpqrstuvwxyz23456789";
export function newBackupCodes(n = 8): string[] {
  return Array.from({ length: n }, () => {
    const s = Array.from(crypto.randomBytes(10), (b) => BACKUP_CHARS[b % BACKUP_CHARS.length]).join("");
    return `${s.slice(0, 5)}-${s.slice(5)}`;
  });
}
export const normaliseBackupCode = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
export const looksLikeBackupCode = (s: string) => normaliseBackupCode(s).length === 10;
