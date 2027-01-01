import { ViewTransition } from "react";

/**
 * Moving between website pages (tapping Apply, a menu link, a programme): the new page slides in
 * from the side while the old one fades away; the header stays put. See .site-in/.site-out in
 * globals.css. Browsers without view transitions, and anyone with reduced motion on, just switch pages.
 */
export default function Template({ children }: { children: React.ReactNode }) {
  return (
    <ViewTransition enter="site-in" exit="site-out" default="none">
      <div>{children}</div>
    </ViewTransition>
  );
}
