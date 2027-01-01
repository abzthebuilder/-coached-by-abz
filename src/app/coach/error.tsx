"use client";
import { ErrorPanel } from "@/components/error-panel";

export default function CoachError({ reset }: { error: Error; reset: () => void }) {
  return <ErrorPanel reset={reset} homeHref="/coach" homeLabel="Back to your dashboard" />;
}
