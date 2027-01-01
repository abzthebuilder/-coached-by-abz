// Emergency only: turns off two-step login for one account, if the phone AND the backup codes are lost.
// Run it on Railway (the app's service → ⋯ → Shell, or `railway run`):
//   npx tsx scripts/turn-off-two-step.ts coach@example.com
// Then log in with just the password and set two-step login up again in Settings.
import "dotenv/config";
import { db } from "../src/lib/db";

async function main() {
  const email = process.argv[2]?.trim().toLowerCase();
  if (!email) throw new Error("Usage: npx tsx scripts/turn-off-two-step.ts you@example.com");
  const r = await db.user.updateMany({ where: { email }, data: { totpSecret: null, totpEnabledAt: null, totpLastStep: null, totpBackupCodes: [] } });
  console.log(r.count ? `Two-step login is now off for ${email}.` : `No account with the email ${email}.`);
}

main().finally(() => db.$disconnect());
