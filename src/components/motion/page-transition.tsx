"use client";
import { ViewTransition, type ReactNode } from "react";
import { usePathname } from "next/navigation";

/**
 * Website, client app and coach dashboard: the new page slides in from the side while the old one
 * fades; the header (and the bottom tabs) stay put. In the app and dashboard the direction follows
 * where you're going (see SlideDirection). Reduced motion, or a browser without view transitions,
 * just switches pages.
 *
 * Keyed by the address so opening a page inside a section (a check-in, a client) slides too: a
 * route template only changes between sections. One wrapper per page means the content appearing
 * after a loading skeleton doesn't slide in a second time. Filters (?day=, ?status=) don't slide.
 */
export function SlideTransition({ children }: { children: ReactNode }) {
  const path = usePathname();
  return (
    <ViewTransition key={path} enter="slide-in" exit="slide-out" default="none">
      <div>{children}</div>
    </ViewTransition>
  );
}
