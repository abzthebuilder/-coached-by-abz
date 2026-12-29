"use client";
import { useEffect, useLayoutEffect, useRef, type CSSProperties, type MouseEvent, type ReactNode } from "react";
import { cx } from "@/lib/cx";

const ACTIVE = ':scope > [aria-current="page"], :scope > [aria-selected="true"], :scope > [aria-pressed="true"]';

/**
 * A row of tabs or chips where the highlight slides to the one you pick instead of jumping.
 * The chosen item keeps its own highlight in the page's HTML; once this has measured the row it
 * draws a single sliding highlight behind the items instead. For links, the highlight moves as
 * soon as you tap, before the next page has arrived.
 */
export function Glide({
  as: Tag = "div",
  className,
  pillClassName,
  onColor = "var(--color-ink)",
  children,
  ...rest
}: {
  as?: "div" | "nav";
  className?: string;
  /** Look of the sliding highlight: should match the chosen item's usual background, border and corners. */
  pillClassName: string;
  /** Text colour of the item the highlight is moving to. */
  onColor?: string;
  children: ReactNode;
  role?: string;
  "aria-label"?: string;
}) {
  const box = useRef<HTMLElement>(null);
  const pill = useRef<HTMLSpanElement>(null);
  const placed = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const active = () => box.current?.querySelector<HTMLElement>(ACTIVE) ?? null;

  const place = (target: HTMLElement | null, animate: boolean) => {
    const b = box.current;
    const p = pill.current;
    if (!b || !p) return;
    if (!target) {
      p.style.opacity = "0";
      b.removeAttribute("data-glide");
      return;
    }
    if (!animate) p.style.transition = "none";
    p.style.opacity = "1";
    p.style.width = `${target.offsetWidth}px`;
    p.style.height = `${target.offsetHeight}px`;
    p.style.transform = `translate(${target.offsetLeft}px, ${target.offsetTop}px)`;
    if (!animate) {
      void p.offsetWidth; // apply the jump before turning the slide back on
      p.style.transition = "";
    }
    b.setAttribute("data-glide", "");
  };

  const settle = () => {
    const b = box.current;
    if (!b) return;
    b.querySelectorAll(":scope > [data-glide-target]").forEach((el) => el.removeAttribute("data-glide-target"));
    b.removeAttribute("data-pending");
    if (timer.current) clearTimeout(timer.current);
  };

  // After every render: follow whichever item is now chosen.
  useLayoutEffect(() => {
    const b = box.current;
    if (!b) return;
    const a = active();
    const target = b.querySelector(":scope > [data-glide-target]");
    if (target && target === a) settle();
    if (!b.hasAttribute("data-pending")) place(a, placed.current);
    placed.current = true;
  });

  useEffect(() => {
    const b = box.current;
    if (!b) return;
    const ro = new ResizeObserver(() => !b.hasAttribute("data-pending") && place(active(), false));
    ro.observe(b);
    return () => {
      ro.disconnect();
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  const onClick = (e: MouseEvent) => {
    const b = box.current;
    const t = (e.target as HTMLElement).closest("a") as HTMLElement | null;
    if (!b || !t || t.parentElement !== b || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    if (t === active()) return;
    settle();
    t.setAttribute("data-glide-target", "");
    b.setAttribute("data-pending", "");
    place(t, true);
    // If the page never changes (e.g. the connection drops), put the highlight back.
    timer.current = setTimeout(() => {
      settle();
      place(active(), true);
    }, 6000);
  };

  return (
    <Tag
      ref={box as never}
      className={cx("relative isolate", className)}
      style={{ "--glide-on": onColor } as CSSProperties}
      onClickCapture={onClick}
      {...rest}
    >
      <span ref={pill} aria-hidden className={cx("glide-pill", pillClassName)} />
      {children}
    </Tag>
  );
}
