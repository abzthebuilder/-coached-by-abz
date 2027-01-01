import type { Metadata } from "next";
import { resetPasswordAction } from "@/app/actions/auth";
import { ActionForm, SubmitButton } from "@/components/form";
import { PasswordField } from "@/components/password-field";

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
      <h1 className="heading text-5xl sm:text-6xl">New password</h1>
      <ActionForm action={resetPasswordAction} className="mt-8 space-y-4">
        <input type="hidden" name="token" value={token} />
        <PasswordField label="New password" hint="At least 10 characters." name="password" autoComplete="new-password" minLength={10} required />
        <PasswordField label="Confirm password" name="confirm" autoComplete="new-password" minLength={10} required />
        <SubmitButton className="w-full">Save password</SubmitButton>
      </ActionForm>
    </div>
  );
}
