import "server-only";
import { cookies } from "next/headers";
import { db } from "./db";
import { randomToken, sha256 } from "./auth";
import { checkTotp, looksLikeBackupCode, normaliseBackupCode } from "./totp";

// After the password is right, a short-lived "half logged in" cookie points at a LoginChallenge.
// The real session is only created once the code from the app (or a backup code) is right too.
const CHALLENGE_COOKIE = "abz_2step";
const CHALLENGE_MINUTES = 10;
export const MAX_CODE_TRIES = 5; // per password entry
const MAX_CHALLENGES = 5; // password entries per 15 minutes before a wait

/** Starts the second step. Returns false if there have been too many attempts recently. */
export async function startChallenge(userId: string): Promise<boolean> {
  const since = new Date(Date.now() - 15 * 60000);
  await db.loginChallenge.deleteMany({ where: { expiresAt: { lt: new Date(Date.now() - 86400000) } } });
  if ((await db.loginChallenge.count({ where: { userId, createdAt: { gt: since } } })) >= MAX_CHALLENGES) return false;
  const token = randomToken();
  const expiresAt = new Date(Date.now() + CHALLENGE_MINUTES * 60000);
  await db.loginChallenge.create({ data: { id: sha256(token), userId, expiresAt } });
  (await cookies()).set(CHALLENGE_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production" && process.env.INSECURE_COOKIES !== "1",
    path: "/",
    expires: expiresAt,
  });
  return true;
}

/** The challenge this browser is part-way through, if it's still valid. */
export async function currentChallenge() {
  const token = (await cookies()).get(CHALLENGE_COOKIE)?.value;
  if (!token) return null;
  const c = await db.loginChallenge.findUnique({ where: { id: sha256(token) }, include: { user: true } });
  if (!c || c.expiresAt < new Date() || c.attempts >= MAX_CODE_TRIES || !c.user.totpEnabledAt) return null;
  return c;
}

/** Uses up one try. False once they've run out. */
export async function useTry(challengeId: string): Promise<boolean> {
  const r = await db.loginChallenge.updateMany({ where: { id: challengeId, attempts: { lt: MAX_CODE_TRIES } }, data: { attempts: { increment: 1 } } });
  return r.count === 1;
}

export async function endChallenge(challengeId?: string) {
  if (challengeId) await db.loginChallenge.updateMany({ where: { id: challengeId }, data: { attempts: MAX_CODE_TRIES } });
  (await cookies()).delete(CHALLENGE_COOKIE);
}

type TwoStepUser = { id: string; totpSecret: string | null; totpLastStep: number | null; totpBackupCodes: string[] };

/**
 * Checks a code from the authenticator app, or a backup code (which is then used up).
 * Each app code works once.
 */
export async function checkSecondStep(user: TwoStepUser, input: string): Promise<"app" | "backup" | null> {
  if (!user.totpSecret) return null;
  const code = input.trim();
  if (/^\d[\d\s]{5,7}$/.test(code)) {
    const step = checkTotp(user.totpSecret, code, Date.now(), user.totpLastStep);
    if (step === null) return null;
    // Only one request can claim this code, even if two arrive at once.
    const r = await db.user.updateMany({
      where: { id: user.id, OR: [{ totpLastStep: null }, { totpLastStep: { lt: step } }] },
      data: { totpLastStep: step },
    });
    return r.count === 1 ? "app" : null;
  }
  if (!looksLikeBackupCode(code)) return null;
  const hash = sha256(normaliseBackupCode(code));
  if (!user.totpBackupCodes.includes(hash)) return null;
  const r = await db.user.updateMany({
    where: { id: user.id, totpBackupCodes: { has: hash } },
    data: { totpBackupCodes: { set: user.totpBackupCodes.filter((h) => h !== hash) } },
  });
  return r.count === 1 ? "backup" : null;
}

export const hashBackupCodes = (codes: string[]) => codes.map((c) => sha256(normaliseBackupCode(c)));
