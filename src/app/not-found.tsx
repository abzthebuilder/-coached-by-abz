import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { ButtonLink, Logo } from "@/components/ui";
import { headingFont } from "./fonts";

export const metadata = { title: "Page not found" };

/** Shown for any address that doesn't exist (and for pages someone isn't allowed to see).
 *  It sends people back to their own home: Today for clients, the dashboard for the coach. */
export default async function NotFound() {
  const user = await getCurrentUser().catch(() => null);
  const home =
    user?.role === "COACH"
      ? { href: "/coach", label: "Back to your dashboard" }
      : user
        ? { href: "/app", label: "Back to Today" }
        : { href: "/", label: "Go to the homepage" };
  return (
    <div className={`site ${headingFont.variable} flex min-h-dvh flex-col bg-[radial-gradient(ellipse_at_top,rgba(212,175,55,0.12),transparent_55%)] px-4`}>
      <header className="mx-auto flex h-16 w-full max-w-md items-center">
        <Link href={home.href} aria-label={`Coached by ABZ: ${home.label.toLowerCase()}`} className="flex min-h-11 items-center">
          <Logo site className="text-[1.625rem]" />
        </Link>
      </header>
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center pb-24">
        <div className="eyebrow">Page not found</div>
        <h1 className="heading mt-3 text-5xl sm:text-6xl">Wrong turn</h1>
        <p className="mt-4 text-mute">
          This page doesn&apos;t exist, or it isn&apos;t yours to see. If someone sent you a link, it may have expired.
        </p>
        <ButtonLink href={home.href} className="mt-8 w-full">
          {home.label}
        </ButtonLink>
        {!user && (
          <Link href="/login" className="mt-3 inline-flex min-h-11 items-center justify-center text-sm text-mute underline underline-offset-4 hover:text-bone">
            Client login
          </Link>
        )}
      </main>
    </div>
  );
}
