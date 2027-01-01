import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { loginAction } from "@/app/actions/auth";
import { ActionForm, SubmitButton } from "@/components/form";
import { Field } from "@/components/ui";
import { PasswordField } from "@/components/password-field";
import { pageDescriptions } from "@/content/site";

export const metadata = { title: "Client Login", description: pageDescriptions.login };

const CODE_NOTICE: Record<string, string> = {
  locked: "Too many wrong codes. Log in again with your password, then type the newest code from your app.",
  expired: "That took too long. Log in again with your password.",
};

export default async function Login({ searchParams }: { searchParams: Promise<{ code?: string }> }) {
  const user = await getCurrentUser();
  if (user) redirect(user.role === "COACH" ? "/coach" : "/app");
  const notice = CODE_NOTICE[(await searchParams).code ?? ""];
  return (
    <div>
      <div className="eyebrow mb-2">Client portal</div>
      <h1 className="heading text-5xl sm:text-6xl">Log in</h1>
      <p className="mt-3 text-mute">Your training, targets, check-ins and progress, all in one place.</p>
      {notice && (
        <p role="alert" className="mt-6 rounded-xl border border-warn/40 bg-warn/10 p-3 text-sm text-warn">
          {notice}
        </p>
      )}
      <ActionForm action={loginAction} focusOnError="password" className="mt-8 space-y-4">
        <Field label="Email">
          <input className="field" type="email" name="email" autoComplete="email" required />
        </Field>
        <PasswordField label="Password" name="password" autoComplete="current-password" required />
        <SubmitButton pendingText="Logging in…" className="w-full">
          Log in
        </SubmitButton>
      </ActionForm>
      <p className="mt-4 text-center text-sm">
        <Link href="/forgot" className="text-gold underline underline-offset-4">
          Forgot your password?
        </Link>
      </p>
      <p className="mt-6 text-sm text-faint">New client? Use the invite link from your coach to set up your account.</p>
    </div>
  );
}
