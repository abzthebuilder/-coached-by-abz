"use client";
import { useEffect, useState, type ReactNode } from "react";
import { tipCookie } from "@/lib/tips";

function remember(id: string) {
  const secure = location.protocol === "https:" ? "; secure" : "";
  document.cookie = `${tipCookie(id)}=1; path=/; max-age=31536000; samesite=lax${secure}`;
}

/** A one-time "here's where things are" tip. Only rendered while not yet dismissed. */
export function NavTip({ id, children }: { id: string; children: ReactNode }) {
  const [show, setShow] = useState(true);
  useEffect(() => {
    // Dismissed before this used a cookie: carry that over once.
    try {
      if (localStorage.getItem(tipCookie(id))) {
        remember(id);
        localStorage.removeItem(tipCookie(id));
        setShow(false);
      }
    } catch {}
  }, [id]);
  if (!show) return null;
  return (
    <div role="note" className="mb-4 flex items-start gap-3 rounded-xl border border-gold/40 bg-gold/10 p-3 text-sm">
      <div className="flex-1 leading-snug">{children}</div>
      <button
        type="button"
        onClick={() => {
          remember(id);
          setShow(false);
        }}
        className="press min-h-11 shrink-0 rounded-lg bg-gold px-3.5 text-sm font-semibold text-ink"
      >
        Got it
      </button>
    </div>
  );
}
