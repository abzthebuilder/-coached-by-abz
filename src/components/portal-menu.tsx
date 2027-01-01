"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { logoutAction } from "@/app/actions/auth";
import { clearAllCheckInDrafts } from "@/lib/checkin-draft";
import { cx } from "./ui";

const ICONS = {
  today: "M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-5v-6h-4v6H5a1 1 0 0 1-1-1v-9.5Z",
  training: "M3 10v4M6 7v10M9 12h6M18 7v10M21 10v4M6 12h3M15 12h3",
  nutrition: "M12 21c-4.4 0-7-3-7-7 0-3.5 2.5-6.5 7-7 4.5.5 7 3.5 7 7 0 4-2.6 7-7 7ZM12 7c0-2 1-3.5 3-4",
  progress: "M4 20V10M10 20V4M16 20v-7M22 20H2",
  checkins: "M5 4h14v16l-3-2-3 2-3-2-3 2-2-1.3V4ZM9 9h6M9 13h4",
  chat: "M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12ZM8.5 11.5h.01M12 11.5h.01M15.5 11.5h.01",
  account: "M20 21v-1a5 5 0 0 0-5-5H9a5 5 0 0 0-5 5v1M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z",
  clients: "M16 19v-1a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v1M9 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM22 19v-1a4 4 0 0 0-3-3.9M16 4.1a3 3 0 0 1 0 5.8",
  invite: "M15 19v-1a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v1M8.5 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM19 8v6M22 11h-6",
  leads: "M4 4h16v12H5.2L4 17.2V4ZM8 8h8M8 12h5",
  settings:
    "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM19 12a7 7 0 0 0-.1-1.2l2-1.6-2-3.4-2.4 1a7 7 0 0 0-2-1.2L14 3h-4l-.5 2.6a7 7 0 0 0-2 1.2l-2.4-1-2 3.4 2 1.6a7 7 0 0 0 0 2.4l-2 1.6 2 3.4 2.4-1a7 7 0 0 0 2 1.2L10 21h4l.5-2.6a7 7 0 0 0 2-1.2l2.4 1 2-3.4-2-1.6c.1-.4.1-.8.1-1.2Z",
  message: "M4 5h16v11H8l-4 3.5V5ZM8 9.5h8M8 12.5h5",
  website: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM3 12h18M12 3c2.5 2.5 3.8 5.5 3.8 9s-1.3 6.5-3.8 9c-2.5-2.5-3.8-5.5-3.8-9S9.5 5.5 12 3Z",
} as const;
export type MenuIcon = keyof typeof ICONS;

export type MenuItem = {
  href: string;
  label: string;
  /** One line saying what's there. */
  desc: string;
  icon: MenuIcon;
  /** A number shows as a count; a string as a small label (e.g. "New reply"). */
  badge?: number | string;
  /** Extra paths that count as "you are here" (e.g. a client's page under Clients). */
  also?: string;
  /** Shortcuts to sections of the page. */
  jump?: { href: string; label: string }[];
};
export type MenuGroup = { title: string; items: MenuItem[] };

function Icon({ name, size = 20 }: { name: MenuIcon; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={ICONS[name]} />
    </svg>
  );
}

/**
 * The header's Menu button. Opens a panel listing everything in the portal,
 * each with a line saying what's there, plus Log out.
 */
export function PortalMenu({ name, role, groups }: { name: string; role: string; groups: MenuGroup[] }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const path = usePathname();
  const close = useCallback(() => ref.current?.close(), []);

  // Back/forward or any other navigation closes the menu.
  useEffect(() => {
    close();
  }, [path, close]);

  // A dot on the Menu button when something inside needs attention (a new message, a new reply…).
  const attention = groups.some((g) => g.items.some((i) => (typeof i.badge === "number" ? i.badge > 0 : !!i.badge)));
  const roots = new Set(groups.flatMap((g) => g.items.map((i) => i.href)).filter((h) => h.split("/").length === 2));
  const isHere = (i: MenuItem) => {
    if (i.href.includes("#")) return false; // a shortcut into a page, not a page
    const base = i.href;
    if (i.also && path.startsWith(i.also)) return true;
    return roots.has(base) ? path === base : path === base || path.startsWith(base + "/");
  };

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => {
          ref.current?.showModal();
          setOpen(true);
        }}
        className="press relative flex min-h-11 items-center gap-1.5 rounded-xl px-2.5 text-sm font-semibold text-bone hover:text-gold"
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden>
          <path d="M4 7h16M4 12h16M4 17h16" />
        </svg>
        <span className="@max-[17rem]:sr-only">Menu</span>
        {attention && (
          <span className="absolute right-1 top-2 h-2 w-2 rounded-full bg-gold ring-2 ring-ink">
            <span className="sr-only">, something new inside</span>
          </span>
        )}
      </button>
      <dialog
        ref={ref}
        aria-label="Menu"
        onClose={() => setOpen(false)}
        onClick={(e) => e.target === ref.current && close()}
        onKeyDown={(e) => {
          // Tab and Shift+Tab go round the menu rather than out of it to the browser's own controls.
          if (e.key !== "Tab" || !ref.current) return;
          const els = [...ref.current.querySelectorAll<HTMLElement>("a[href], button, summary, input, select, textarea")].filter(
            (el) => el.offsetParent !== null && !el.hasAttribute("disabled"),
          );
          const first = els[0];
          const last = els[els.length - 1];
          if (e.shiftKey && document.activeElement === first) {
            e.preventDefault();
            last?.focus();
          } else if (!e.shiftKey && document.activeElement === last) {
            e.preventDefault();
            first?.focus();
          }
        }}
        className="drawer-right m-0 ml-auto h-dvh max-h-none w-full max-w-sm overscroll-contain border-l border-line bg-ink p-0 text-bone backdrop:bg-black/70"
      >
        <div className="flex h-full flex-col" style={{ paddingTop: "env(safe-area-inset-top)" }}>
          <div className="flex items-center justify-between gap-3 border-b border-line/70 px-5 py-3">
            <div className="min-w-0">
              <div className="eyebrow">{role}</div>
              <div className="font-semibold leading-snug [overflow-wrap:anywhere]">{name}</div>
            </div>
            <button type="button" onClick={close} aria-label="Close menu" className="flex min-h-11 min-w-11 items-center justify-center rounded-xl text-mute hover:text-bone">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden>
                <path d="M6 6l12 12M18 6 6 18" />
              </svg>
            </button>
          </div>

          <nav aria-label="Everything in your portal" className="flex-1 space-y-4 overflow-y-auto px-3 py-3">
            {groups.map((g) => (
              <section key={g.title}>
                <h2 className="eyebrow mb-1 px-2">{g.title}</h2>
                <ul className="space-y-0.5">
                  {g.items.map((i) => {
                    const here = isHere(i);
                    return (
                      <li key={i.href}>
                        <Link
                          href={i.href}
                          onClick={close}
                          aria-current={here ? "page" : undefined}
                          className={cx("flex items-center gap-3 rounded-xl px-2 py-2", here ? "bg-gold/10" : "hover:bg-char active:bg-char-2")}
                        >
                          <span className={cx("flex h-9 w-9 shrink-0 items-center justify-center rounded-lg", here ? "bg-gold text-ink" : "bg-char-2 text-gold")}>
                            <Icon name={i.icon} />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className={cx("flex items-center gap-2 font-semibold", here && "text-gold")}>
                              {i.label}
                              {typeof i.badge === "number" && i.badge > 0 && (
                                <span className="rounded-full bg-gold px-1.5 text-xs font-bold leading-5 text-ink">
                                  {i.badge > 99 ? "99+" : i.badge}
                                  <span className="sr-only"> new</span>
                                </span>
                              )}
                              {typeof i.badge === "string" && i.badge && (
                                <span className="rounded-full bg-gold/15 px-2 text-xs font-semibold leading-5 text-gold">{i.badge}</span>
                              )}
                            </span>
                            <span className="block text-[13px] leading-snug text-mute">{i.desc}</span>
                          </span>
                        </Link>
                        {i.jump && (
                          <div className="mb-1 ml-14 flex flex-wrap gap-1.5">
                            {i.jump.map((j) => (
                              <Link key={j.href} href={j.href} onClick={close} className="press rounded-full border border-line px-2.5 py-1 text-xs text-mute hover:border-gold/60 hover:text-bone">
                                {j.label}
                              </Link>
                            ))}
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </nav>

          <div className="safe-bottom border-t border-line/70 px-5 pt-3">
            <form action={logoutAction} onSubmit={clearAllCheckInDrafts}>
              <button className="press flex min-h-11 w-full items-center justify-center rounded-xl border border-line bg-char-2 text-[15px] font-semibold text-bone hover:border-gold/60">
                Log out
              </button>
            </form>
            <div className="flex justify-center gap-5 py-2.5 text-xs text-faint">
              <Link href="/privacy" onClick={close} className="hover:text-bone">
                Privacy
              </Link>
              <Link href="/terms" onClick={close} className="hover:text-bone">
                Terms
              </Link>
            </div>
          </div>
        </div>
      </dialog>
    </>
  );
}
