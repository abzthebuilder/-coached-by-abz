import Link from "next/link";
import { redirect } from "next/navigation";
import { verifyLoginAction } from "@/app/actions/auth";
import { ActionForm, SubmitButton } from "@/components/form";
import { Field } from "@/components/ui";
import { currentChallenge } from "@/lib/two-step";

export const metadata = { title: "Enter your code" };
export const dynamic = "force-dynamic";

export default async function VerifyLogin({ searchParams }: { searchParams: Promise<{ backup?: string }> }) {
  if (!(await currentChallenge())) redirect("/login");
  const backup = (await searchParams).backup === "1";
  return (
    <div>
      <div className="eyebrow mb-2">Two-step login</div>
      <h1 className="heading text-5xl sm:text-6xl">{backup ? "Backup code" : "Enter your code"}</h1>
      <p className="mt-3 text-mute">
        {backup
          ? "Type one of the backup codes you saved when you turned on two-step login. Each one works once."
          : "Open your authenticator app (for example Passwords on iPhone, or Google Authenticator) and type the 6-digit code for Coached by ABZ."}
      </p>
      <ActionForm action={verifyLoginAction} focusOnError="code" className="mt-8 space-y-4">
        <Field label={backup ? "Backup code" : "6-digit code"}>
          {backup ? (
            <input className="field font-mono tracking-wider" name="code" autoComplete="off" autoCapitalize="none" spellCheck={false} placeholder="abcde-fghjk" required autoFocus />
          ) : (
            <input
              className="field text-center font-mono text-2xl tracking-[0.4em]"
              name="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9 ]{6,7}"
              maxLength={7}
              placeholder="123456"
              required
              autoFocus
            />
          )}
        </Field>
        <SubmitButton pendingText="Checking…" className="w-full">
          Log in
        </SubmitButton>
      </ActionForm>
      <div className="mt-6 space-y-1 text-center text-sm">
        <p>
          <Link href={backup ? "/login/verify" : "/login/verify?backup=1"} className="inline-flex min-h-11 items-center text-gold underline underline-offset-4">
            {backup ? "Use the code from my app instead" : "Lost your phone? Use a backup code"}
          </Link>
        </p>
        <p>
          <Link href="/login" className="inline-flex min-h-11 items-center text-mute underline underline-offset-4">
            Start again
          </Link>
        </p>
      </div>
    </div>
  );
}
