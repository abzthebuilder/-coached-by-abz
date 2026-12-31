import type { Metadata } from "next";
import Link from "next/link";
import { Logo, SkipLink } from "@/components/ui";
import { ServiceWorker } from "@/components/service-worker";
import { headingFont } from "../fonts";

// Private pages: keep them out of search results.
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={`site ${headingFont.variable} flex min-h-dvh flex-col bg-[radial-gradient(ellipse_at_top,rgba(212,175,55,0.12),transparent_55%)] px-4`}>
      <SkipLink />
      <ServiceWorker />
      <header className="mx-auto flex h-16 w-full max-w-md items-center">
        <Link href="/" aria-label="Back to Coached by ABZ" className="flex min-h-11 items-center">
          <Logo site className="text-[1.625rem]" />
        </Link>
      </header>
      <main id="main" tabIndex={-1} className="mx-auto w-full max-w-md flex-1 pb-10 pt-6">
        {children}
      </main>
      <footer className="pb-5 text-center text-xs text-faint">
        <Link href="/privacy" className="inline-flex min-h-11 items-center underline underline-offset-4 hover:text-bone">
          Privacy policy
        </Link>{" "}
        ·{" "}
        <Link href="/terms" className="inline-flex min-h-11 min-w-11 items-center justify-center underline underline-offset-4 hover:text-bone">
          Terms
        </Link>
      </footer>
    </div>
  );
}
