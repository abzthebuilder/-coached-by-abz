import { ViewTransition, type ReactNode } from "react";

/** Wraps each coach page so moving between pages eases the new one in (see .page-in in globals.css). */
export function PageTransition({ children }: { children: ReactNode }) {
  return (
    <ViewTransition enter="page-in" exit="page-out" default="none">
      {children}
    </ViewTransition>
  );
}

/**
 * Website and client app: the new page slides in from the side while the old one fades; the header
 * (and the app's bottom tabs) stay put. In the app the direction follows where you're going
 * (see SlideDirection). Reduced motion, or a browser without view transitions, just switches pages.
 */
export function SlideTransition({ children }: { children: ReactNode }) {
  return (
    <ViewTransition enter="slide-in" exit="slide-out" default="none">
      <div>{children}</div>
    </ViewTransition>
  );
}
