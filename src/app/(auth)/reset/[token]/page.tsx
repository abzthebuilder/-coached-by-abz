import type { Metadata } from "next";
import { resetPasswordAction } from "@/app/actions/auth";
import { ActionForm, SubmitButton } from "@/components/form";
import { Field } from "@/components/ui";

// Setting openGraph here replaces the site-wide one, so the picture is named again.
const PREVIEW_IMAGE = { url: "/opengraph-image", width: 1200, height: 630, alt: "Coached by ABZ" };

// Private, one-time page: its own link preview and kept out of search engines.
export const metadata: Metadata = {
  title: "Reset password",
  robots: { index: false, follow: false },
  openGraph: {
    type: "website",
    siteName: "Coached by ABZ",
    images: [PREVIEW_IMAGE],
    title: "Choose a new password",
    description: "Your one-time link to choose a new Coached by ABZ password.",
  },
  twitter: { card: "summary_large_image", title: "Choose a new password", images: [PREVIEW_IMAGE.url] },
};

export default async function Reset({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return (
    <div>
      <h1 className="font-display text-5xl uppercase leading-none">New password</h1>
      <ActionForm action={resetPasswordAction} className="mt-8 space-y-4">
        <input type="hidden" name="token" value={token} />
        <Field label="New password" hint="At least 10 characters.">
          <input className="field" type="password" name="password" autoComplete="new-password" minLength={10} required />
        </Field>
        <Field label="Confirm password">
          <input className="field" type="password" name="confirm" autoComplete="new-password" minLength={10} required />
        </Field>
        <SubmitButton className="w-full">Save password</SubmitButton>
      </ActionForm>
    </div>
  );
}
