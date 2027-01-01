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
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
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
        className="flex h-11 w-11 items-center justify-center rounded-xl border border-line"
      >
        <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
          {open ? (
            <path d="M4 4l12 12M16 4L4 16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          ) : (
            <path d="M3 6h14M3 10h14M3 14h14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          )}
        </svg>
      </button>
      {open && (
        <nav id="mobile-nav" aria-label="Menu" className="absolute inset-x-0 top-16 border-b border-line bg-ink px-4 pb-5 pt-2">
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
      )}
    </div>
  );
}
