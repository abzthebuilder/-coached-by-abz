"use client";
import Link from "next/link";
import { useEffect } from "react";

/** What people see when a page fails to load. Inside the app it sits under the normal header and tabs,
 *  so they can carry on somewhere else. */
export function ErrorPanel({ reset, homeHref, homeLabel }: { reset: () => void; homeHref: string; homeLabel: string }) {
  useEffect(() => {
    document.getElementById("main")?.focus();
  }, []);
  return (
    <div role="alert" className="flex min-h-[60dvh] flex-col items-center justify-center px-4 text-center">
      <div className="eyebrow">Something went wrong</div>
      <h1 className="mt-2 font-display text-4xl uppercase leading-tight">This page didn&apos;t load</h1>
      <p className="mt-3 max-w-sm text-mute">
        It&apos;s not you. Try again, and if it keeps happening, let ABZ know. Nothing you&apos;ve saved has been lost.
      </p>
      <button onClick={reset} className="mt-7 min-h-12 w-full max-w-xs rounded-xl bg-gold px-5 font-semibold text-ink">
        Try again
      </button>
      <Link href={homeHref} className="mt-2 inline-flex min-h-11 items-center text-sm text-mute underline underline-offset-4 hover:text-bone">
        {homeLabel}
      </Link>
    </div>
  );
}
