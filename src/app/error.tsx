"use client";
import { ErrorPanel } from "@/components/error-panel";

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <main id="main" tabIndex={-1} className="mx-auto min-h-dvh max-w-md outline-none">
      <ErrorPanel reset={reset} homeHref="/" homeLabel="Go to the homepage" />
    </main>
  );
}
