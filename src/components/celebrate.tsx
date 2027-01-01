"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Celebration } from "@/lib/celebrate";
import { Close } from "./icons";

const EVENT = "abz:celebrate";

/** Show one or more celebrations (they play one after another). */
export function celebrate(list: Celebration[] | undefined) {
  if (!list?.length || typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<Celebration[]>(EVENT, { detail: list }));
}

const ICONS: Record<Celebration["kind"], string> = {
  // trophy
  pr: "M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4ZM7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3",
  // calendar with tick
  week: "M4 6h16v14H4zM4 10h16M9 3v4M15 3v4M9 15l2 2 4-4",
  // flame
  streak: "M12 3c1 3.5 5 5.5 5 10a5 5 0 0 1-10 0c0-2.5 1.5-4 2.5-5 .3 1.6 1 2.6 2 3 0-3 .5-5.5.5-8Z",
  // footsteps
  steps: "M8 20c-1.5 0-2.5-1-2.5-3s1-3.5 2.5-3.5S10.5 15 10.5 17 9.5 20 8 20ZM16 13c-1.5 0-2.5-1-2.5-3s1-3.5 2.5-3.5 2.5 1.5 2.5 3.5-1 3-2.5 3ZM6 11h4M14 4h4",
};

// Sparks fly out from the badge at even angles; distances vary a little so it doesn't look mechanical.
const SPARKS = Array.from({ length: 12 }, (_, i) => {
  const a = (i / 12) * Math.PI * 2;
  const d = 30 + (i % 3) * 9;
  return { dx: `${Math.round(Math.cos(a) * d)}px`, dy: `${Math.round(Math.sin(a) * d)}px`, delay: `${150 + (i % 4) * 25}ms` };
});

/**
 * Lives in the portal layout, so a celebration keeps playing while the page changes underneath
 * (e.g. saving a workout and going back to Training). Announced politely to screen readers.
 */
export function CelebrationHost() {
  const [queue, setQueue] = useState<Celebration[]>([]);
  const [leaving, setLeaving] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const current = queue[0];

  useEffect(() => {
    const on = (e: Event) => setQueue((q) => [...q, ...(e as CustomEvent<Celebration[]>).detail]);
    window.addEventListener(EVENT, on);
    return () => window.removeEventListener(EVENT, on);
  }, []);

  const dismiss = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    setLeaving(true);
    timer.current = setTimeout(() => {
      setLeaving(false);
      setQueue((q) => q.slice(1));
    }, 260);
  }, []);

  useEffect(() => {
    if (!current) return;
    timer.current = setTimeout(dismiss, current.action ? 7000 : 4500);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [current, dismiss]);

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 z-[60] flex justify-center px-4"
      style={{ top: "calc(env(safe-area-inset-top) + 0.5rem)" }}
    >
      {current && (
        <div
          key={`${current.kind}-${current.title}-${current.detail}`}
          data-leaving={leaving ? "" : undefined}
          className="celebrate pointer-events-auto relative w-full max-w-sm overflow-hidden rounded-2xl border border-gold/60 bg-char shadow-[0_16px_40px_rgba(0,0,0,0.75),0_0_32px_-6px_color-mix(in_oklab,var(--color-gold)_50%,transparent)]"
        >
          <div className="celebrate-sheen pointer-events-none absolute inset-0" aria-hidden />
          <div className="relative flex items-center gap-3 p-3.5 pr-2">
            <div className="relative h-12 w-12 shrink-0" aria-hidden>
              {SPARKS.map((s, i) => (
                <span key={i} className="spark" style={{ ["--dx" as string]: s.dx, ["--dy" as string]: s.dy, ["--delay" as string]: s.delay }} />
              ))}
              <div className="badge-pop flex h-12 w-12 items-center justify-center rounded-full bg-gold text-ink shadow-[0_0_24px_color-mix(in_oklab,var(--color-gold)_60%,transparent)]">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                  <path d={ICONS[current.kind]} />
                </svg>
              </div>
            </div>
            <div className="min-w-0 flex-1">
              <div className="font-display text-xl uppercase leading-tight text-gold">{current.title}</div>
              <div className="text-sm text-bone [overflow-wrap:anywhere]">{current.detail}</div>
              {current.action && (
                <Link href={current.action.href} onClick={dismiss} className="mt-1 inline-flex min-h-11 items-center text-sm font-semibold text-gold underline underline-offset-4">
                  {current.action.label}
                </Link>
              )}
            </div>
            <button type="button" onClick={dismiss} aria-label="Dismiss" className="flex min-h-11 min-w-11 shrink-0 items-center justify-center self-start text-mute">
              <Close size={18} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
