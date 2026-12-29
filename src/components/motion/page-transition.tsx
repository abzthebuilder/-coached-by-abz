import { ViewTransition, type ReactNode } from "react";

/** Wraps each portal page so moving between pages eases the new one in (see globals.css). */
export function PageTransition({ children }: { children: ReactNode }) {
  return (
    <ViewTransition enter="page-in" exit="page-out" default="none">
      {children}
    </ViewTransition>
  );
}
