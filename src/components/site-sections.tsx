import type { ReactNode } from "react";
import { cx } from "./ui";

/** Small titles (list items, columns): the body font, so the big Anton headings keep their impact. */
export const SMALL_TITLE = "text-lg font-semibold leading-snug text-bone text-balance sm:text-xl";

/** Section headings on the public site. */
export const H2 = "heading text-[2.625rem] sm:text-6xl";

export function Tick({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 16 16"
      className={cx("h-4 w-4 shrink-0 text-gold", className)}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="m2.5 8.5 3.5 3.5 7.5-8" />
    </svg>
  );
}

/** A list of what's included, split by fine lines. */
export function PointList({ points, className }: { points: string[]; className?: string }) {
  return (
    <ul className={cx("divide-y divide-line border-y border-line", className)}>
      {points.map((p) => (
        <li key={p} className="flex gap-4 py-3.5 text-mute">
          <Tick className="mt-1" />
          <span>{p}</span>
        </li>
      ))}
    </ul>
  );
}

/** Numbered (or plain) rows split by fine lines, used instead of boxes. */
export function Rows({
  items,
  numbered,
  as: Tag = "ul",
  headingAs: Heading = "h3",
}: {
  items: { title: string; body: ReactNode; n?: string }[];
  numbered?: boolean;
  as?: "ul" | "ol";
  headingAs?: "h2" | "h3";
}) {
  return (
    <Tag className="divide-y divide-line border-y border-line">
      {items.map((it, i) => (
        <li key={it.title} className={cx("py-6 md:py-7", numbered && "grid grid-cols-[3rem_1fr] sm:grid-cols-[4.5rem_1fr]")}>
          {numbered && (
            <span aria-hidden className="heading text-2xl leading-7! text-gold sm:text-[1.75rem]">
              {it.n ?? `0${i + 1}`}
            </span>
          )}
          <div>
            <Heading className={SMALL_TITLE}>{it.title}</Heading>
            <p className="mt-2 max-w-xl leading-relaxed text-mute">{it.body}</p>
          </div>
        </li>
      ))}
    </Tag>
  );
}

/** Short points side by side, each under a fine line. */
export function Columns({ items, className, headingAs: Heading = "h3" }: { items: { title: string; body: string }[]; className?: string; headingAs?: "h2" | "h3" }) {
  return (
    <ul className={cx("grid gap-x-5 gap-y-7 min-[30rem]:grid-cols-2 sm:gap-x-8 sm:gap-y-9", className)}>
      {items.map((it) => (
        <li key={it.title} className="border-t border-gold/50 pt-4">
          <Heading className={SMALL_TITLE}>{it.title}</Heading>
          <p className="mt-2 text-[15px] leading-normal sm:leading-relaxed text-mute">{it.body}</p>
        </li>
      ))}
    </ul>
  );
}
