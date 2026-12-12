"use client";
import { useEffect, useState, type ReactNode } from "react";

/** A one-time "here's where things are" tip. Hidden for good once dismissed on this device. */
export function NavTip({ id, children }: { id: string; children: ReactNode }) {
  const key = `abz-tip-${id}`;
  const [show, setShow] = useState(false);
  useEffect(() => {
    try {
      if (!localStorage.getItem(key)) setShow(true);
    } catch {
      // No storage (private mode): skip the tip rather than show it on every page.
    }
  }, [key]);
  if (!show) return null;
  const dismiss = () => {
    setShow(false);
    try {
      localStorage.setItem(key, "1");
    } catch {}
  };
  return (
    <div role="note" className="mb-4 flex items-start gap-3 rounded-xl border border-gold/40 bg-gold/10 p-3 text-sm">
      <div className="flex-1 leading-snug">{children}</div>
      <button type="button" onClick={dismiss} className="min-h-9 shrink-0 rounded-lg bg-gold px-3 text-sm font-semibold text-ink">
        Got it
      </button>
    </div>
  );
}
