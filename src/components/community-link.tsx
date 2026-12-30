"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cx } from "./ui";

/** Header button for the community group chat, labelled, with an unread count. */
export function CommunityLink({ href, unread: count }: { href: string; unread: number }) {
  const path = usePathname();
  const here = path.startsWith(href);
  // While you're reading the chat, everything is read: no badge.
  const unread = here ? 0 : count;
  return (
    <Link
      href={href}
      aria-label={unread > 0 ? `Chat, ${unread} unread` : "Chat"}
      aria-current={here ? "page" : undefined}
      className={cx(
        "press relative flex min-h-11 items-center gap-1.5 rounded-xl px-2.5 text-sm font-semibold",
        here ? "text-gold" : "text-bone hover:text-gold",
      )}
    >
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12Z" />
        <path d="M8.5 11.5h.01M12 11.5h.01M15.5 11.5h.01" />
      </svg>
      {/* Icon only when the header runs out of room (small phone with large text). */}
      <span className="@max-[17rem]:sr-only">Chat</span>
      {unread > 0 && (
        <span aria-hidden className="min-w-5 rounded-full bg-gold px-1 text-center text-xs font-bold leading-5 text-ink">
          {unread > 99 ? "99+" : unread}
        </span>
      )}
    </Link>
  );
}
