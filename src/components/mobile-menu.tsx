"use client";
import { SiteNavLink } from "./site-nav-link";
import { useEffect, useRef, useState } from "react";

export function MobileMenu({ items }: { items: { href: string; label: string }[] }) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  // While open: Escape or a tap outside closes it, and Tab stays within the header and menu
  // (the page behind is covered, so focus there would be hidden).
  useEffect(() => {
    if (!open) return;
    const area = () => wrap.current?.closest("header") ?? wrap.current;
    const close = () => {
      setOpen(false);
      button.current?.focus();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") return close();
      const box = area();
      if (e.key !== "Tab" || !box) return;
      const els = [...box.querySelectorAll<HTMLElement>("button, a[href]")].filter((el) => el.offsetParent !== null);
      const first = els[0];
      const last = els[els.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      } else if (!box.contains(document.activeElement)) {
        e.preventDefault();
        first.focus();
      }
    };
    const onPointer = (e: PointerEvent) => {
      const box = area();
      if (box && !box.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    // The page behind is dimmed, so it shouldn't scroll under your finger either.
    const root = document.documentElement;
    const before = root.style.overflow;
    root.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
      root.style.overflow = before;
    };
  }, [open]);

  return (
    <div ref={wrap} className="md:hidden">
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls="mobile-nav"
        aria-label={open ? "Close menu" : "Open menu"}
        onClick={() => setOpen((o) => !o)}
        className="press flex h-11 w-11 items-center justify-center rounded-xl border border-line"
      >
        {/* Three lines that turn into a cross (see .menu-icon in globals.css). */}
        <span aria-hidden className="menu-icon">
          <span />
          <span />
          <span />
        </span>
      </button>
      {/* Always rendered so it can slide closed as well as open; inert while closed, so it can't be reached. */}
      <div aria-hidden data-open={open || undefined} className="menu-backdrop absolute inset-x-0 top-16 h-dvh bg-ink/60" onPointerDown={() => setOpen(false)} />
      <nav
        id="mobile-nav"
        aria-label="Menu"
        inert={!open}
        data-open={open || undefined}
        className="menu-panel absolute inset-x-0 top-16 border-b border-line bg-ink px-4 pb-5 pt-2 shadow-[0_24px_48px_-12px_rgba(0,0,0,0.6)]"
      >
        {items.map((i) => (
          <SiteNavLink
            key={i.href}
            href={i.href}
            onClick={() => setOpen(false)}
            className="block border-b border-line/60 py-4 heading text-2xl last:border-0"
            activeClassName="text-gold"
          >
            {i.label}
          </SiteNavLink>
        ))}
      </nav>
    </div>
  );
}
