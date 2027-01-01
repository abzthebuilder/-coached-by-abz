import type { ReactNode } from "react";
import { cx } from "./ui";
import { intakeLabels } from "@/content/site";
import type { Intake } from "@/lib/settings";

/** Small titles (list items, columns): the body font, so the big Anton headings keep their impact. */
export const SMALL_TITLE = "text-lg font-semibold leading-snug text-bone text-balance sm:text-xl";

/** Section headings on the public site. */
export const H2 = "heading text-[2.625rem] sm:text-6xl";

/**
 * Website wording can mark its key words with **double stars**; they show bold and near-white so a line can be
 * skimmed. React escapes the text, so this never turns wording into HTML.
 */
export function Emph({ text }: { text: string }) {
  const parts = text.split(/\*\*(.+?)\*\*/);
  return (
    <>
      {parts.map((part, i) =>
        i % 2 ? (
          <strong key={i} className="font-semibold text-bone">
            {part}
          </strong>
        ) : (
          part
        ),
      )}
    </>
  );
}

/** A gold tick in a soft gold circle, lined up with the first line of the text beside it. */
export function Tick({ className }: { className?: string }) {
  return (
    <span aria-hidden className={cx("inline-flex h-[1.375rem] w-[1.375rem] shrink-0 items-center justify-center rounded-full bg-gold/15 text-gold", className)}>
      <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
        <path d="m2.5 8.5 3.5 3.5 7.5-8" />
      </svg>
    </span>
  );
}

/** The quieter partner to Tick, for "not for you" points. */
export function Cross({ className }: { className?: string }) {
  return (
    <span aria-hidden className={cx("inline-flex h-[1.375rem] w-[1.375rem] shrink-0 items-center justify-center rounded-full bg-bone/[0.07] text-faint", className)}>
      <svg viewBox="0 0 16 16" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round">
        <path d="m4 4 8 8M12 4l-8 8" />
      </svg>
    </span>
  );
}

/** "Is it right for you?": who it suits and who it doesn't, side by side from tablet size up. */
export function FitCheck({ fit, className }: { fit: { eyebrow: string; title: string; yes: string[]; no: string[] }; className?: string }) {
  return (
    <section aria-labelledby="fit-title" className={className}>
      <div className="eyebrow mb-4">{fit.eyebrow}</div>
      <h2 id="fit-title" className={H2}>
        {fit.title}
      </h2>
      <div className="reveal mt-10 grid gap-5 md:grid-cols-2 md:gap-6">
        <div className="border border-gold/50 bg-char p-6 sm:p-8">
          <h3 className={SMALL_TITLE}>This is for you if</h3>
          <ul className="mt-5 space-y-4">
            {fit.yes.map((t) => (
              <li key={t} className="flex gap-3.5 text-mute">
                <Tick className="mt-px" />
                <span>
                  <Emph text={t} />
                </span>
              </li>
            ))}
          </ul>
        </div>
        <div className="border border-line p-6 sm:p-8">
          <h3 className={SMALL_TITLE}>It&apos;s not for you if</h3>
          <ul className="mt-5 space-y-4">
            {fit.no.map((t) => (
              <li key={t} className="flex gap-3.5 text-mute">
                <Cross className="mt-px" />
                <span>
                  <Emph text={t} />
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

/** "Taking new clients" with a gold dot (or a quiet dot when full). The coach switches it in Settings. */
export function IntakeStatus({ intake, className }: { intake: Intake; className?: string }) {
  const open = intake === "open";
  return (
    <p className={cx("flex items-center gap-2.5 text-xs font-semibold uppercase tracking-[0.2em]", open ? "text-gold" : "text-mute", className)}>
      <span
        aria-hidden
        className={cx("h-2 w-2 shrink-0 rounded-full", open ? "bg-gold shadow-[0_0_0_4px_color-mix(in_oklab,var(--color-gold)_18%,transparent),0_0_12px_color-mix(in_oklab,var(--color-gold)_60%,transparent)]" : "bg-faint")}
      />
      {intakeLabels[intake]}
    </p>
  );
}

/** Questions that open when tapped (no JavaScript needed). */
export function Faq({ items, title = "Questions", className }: { items: { q: string; a: string }[]; title?: string; className?: string }) {
  return (
    <section className={cx("grid gap-8 md:grid-cols-[1fr_1.35fr] md:gap-16", className)}>
      <h2 className={H2}>{title}</h2>
      <div className="divide-y divide-line border-y border-line">
        {items.map((f) => (
          <details key={f.q} className="group">
            <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-6 py-5 text-lg font-medium hover:text-gold [&::-webkit-details-marker]:hidden">
              {f.q}
              <svg aria-hidden viewBox="0 0 16 16" className="h-4 w-4 shrink-0 text-gold transition-transform duration-200 group-open:rotate-45" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
                <path d="M8 2v12M2 8h12" />
              </svg>
            </summary>
            <p className="max-w-xl pb-6 leading-relaxed text-mute">{f.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

/** A list of what's included, split by fine lines. */
export function PointList({ points, className }: { points: string[]; className?: string }) {
  return (
    <ul className={cx("divide-y divide-line border-y border-line", className)}>
      {points.map((p) => (
        <li key={p} className="flex gap-4 py-3.5 text-mute">
          <Tick className="mt-px" />
          <span>
            <Emph text={p} />
          </span>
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
