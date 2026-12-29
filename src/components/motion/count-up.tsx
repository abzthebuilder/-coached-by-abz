"use client";
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { cx } from "@/lib/cx";
import { fmtNum } from "@/components/ui";

const noSubscribe = () => () => {};
const reducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);

/**
 * A number that counts up like a scoreboard when it comes into view, and rolls to the new value
 * when it changes (e.g. switching 7D/30D). The finished number is what's in the page's HTML, so it
 * reads correctly with no JavaScript, for screen readers, and for anyone who asked for less motion.
 */
export function CountUp({ value, digits = 0, duration = 750, className }: { value: number; digits?: number; duration?: number; className?: string }) {
  // True only while this number is being picked up from the server-rendered page (first load).
  const fromServer = useSyncExternalStore(noSubscribe, () => false, () => true);
  const firstFromServer = useRef(fromServer);
  const [shown, setShown] = useState(value);
  const shownRef = useRef(value);
  const ref = useRef<HTMLSpanElement>(null);
  const raf = useRef(0);
  const mounted = useRef(false);
  // The latest value, and whether we're still waiting for it to scroll into view before counting.
  const latest = useRef(value);
  latest.current = value;
  const waiting = useRef(false);

  const run = (from: number, to: number, ms: number) => {
    cancelAnimationFrame(raf.current);
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / ms);
      const v = t === 1 ? to : from + (to - from) * easeOut(t);
      shownRef.current = v;
      setShown(v);
      if (t < 1) raf.current = requestAnimationFrame(tick);
      else if (ref.current) ref.current.style.minWidth = "";
    };
    raf.current = requestAnimationFrame(tick);
  };

  // First appearance: count up from zero, unless it was already on screen as a finished number.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || reducedMotion() || value === 0) return;
    const r = el.getBoundingClientRect();
    if (firstFromServer.current && r.top < window.innerHeight && r.bottom > 0) return;
    el.style.minWidth = `${r.width}px`; // so the unit beside it doesn't shuffle along while counting
    shownRef.current = 0;
    setShown(0);
    waiting.current = true;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        waiting.current = false;
        run(0, latest.current, duration); // whatever it is by now, not what it was at first
      },
      { threshold: 0.3 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Later changes roll from what's showing to the new number.
  useEffect(() => {
    if (!mounted.current) {
      mounted.current = true;
      return;
    }
    if (waiting.current) return; // it'll count to the new value once it's on screen
    if (reducedMotion()) {
      cancelAnimationFrame(raf.current);
      shownRef.current = value;
      setShown(value);
      return;
    }
    run(shownRef.current, value, 450);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  // Screen readers always get the real number; the counting digits are hidden from them.
  return (
    <span className={cx("tabular", className)}>
      <span className="sr-only">{fmtNum(value, digits)}</span>
      <span ref={ref} aria-hidden className="inline-block">
        {fmtNum(shown, digits)}
      </span>
    </span>
  );
}
