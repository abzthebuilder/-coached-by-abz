"use server";
import QRCode from "qrcode";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { endOtherSessions, requireCoach, verifyPassword } from "@/lib/auth";
import { checkTotp, newBackupCodes, newTotpSecret, otpauthUrl } from "@/lib/totp";
import { checkSecondStep, hashBackupCodes } from "@/lib/two-step";

type Setup = { ok: true; secret: string; url: string; qr: string } | { ok: false; error: string };
type Codes = { ok: true; codes: string[] } | { ok: false; error: string };
type Done = { ok: true } | { ok: false; error: string };

/** Step 1 of turning it on: a new secret to add to the authenticator app. Not active until confirmed. */
export async function startTwoStepAction(): Promise<Setup> {
  const coach = await requireCoach();
  if (coach.totpEnabledAt) return { ok: false, error: "Two-step login is already on." };
  const secret = newTotpSecret();
  await db.user.update({ where: { id: coach.id }, data: { totpSecret: secret, totpLastStep: null, totpBackupCodes: [] } });
  const url = otpauthUrl(secret, coach.email);
  const svg = await QRCode.toString(url, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#000000", light: "#ffffff" } });
  return { ok: true, secret, url, qr: `data:image/svg+xml;utf8,${encodeURIComponent(svg)}` };
}

/** Step 2: the first code from the app proves it's set up. Then it's on, and here are the backup codes. */
export async function confirmTwoStepAction(fd: FormData): Promise<Codes> {
  const coach = await requireCoach();
  if (coach.totpEnabledAt) return { ok: false, error: "Two-step login is already on." };
  if (!coach.totpSecret) return { ok: false, error: "Start again: tap Set up two-step login." };
  const step = checkTotp(coach.totpSecret, String(fd.get("code") ?? "").slice(0, 10));
  if (step === null) return { ok: false, error: "That code didn't match. Type the newest 6-digit code from your app for Coached by ABZ." };
  const codes = newBackupCodes();
  await db.user.update({ where: { id: coach.id }, data: { totpEnabledAt: new Date(), totpLastStep: step, totpBackupCodes: hashBackupCodes(codes) } });
  // Anyone else signed in to this account (an old phone, a shared computer) has to log in again, with a code.
  await endOtherSessions(coach.id);
  revalidatePath("/coach/settings");
  return { ok: true, codes };
}

/** New backup codes (the old ones stop working). Needs a current code. */
export async function newBackupCodesAction(fd: FormData): Promise<Codes> {
  const coach = await requireCoach();
  if (!coach.totpEnabledAt) return { ok: false, error: "Two-step login is off." };
  if (!(await checkSecondStep(coach, String(fd.get("code") ?? "").slice(0, 40))))
    return { ok: false, error: "That code didn't work. Use the newest code from your app, or a backup code." };
  const codes = newBackupCodes();
  await db.user.update({ where: { id: coach.id }, data: { totpBackupCodes: hashBackupCodes(codes) } });
  revalidatePath("/coach/settings");
  return { ok: true, codes };
}

/** Turns it off. Needs the account password. */
export async function disableTwoStepAction(fd: FormData): Promise<Done> {
  const coach = await requireCoach();
  if (!(await verifyPassword(String(fd.get("password") ?? ""), coach.passwordHash))) return { ok: false, error: "That password isn't right." };
  await db.user.update({ where: { id: coach.id }, data: { totpSecret: null, totpEnabledAt: null, totpLastStep: null, totpBackupCodes: [] } });
  revalidatePath("/coach/settings");
  return { ok: true };
}
