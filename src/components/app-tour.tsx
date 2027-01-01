"use client";
import Image from "next/image";
import { useId, useRef, useState, type KeyboardEvent } from "react";
import type { appTour as Tour } from "@/content/site";
import { ICONS } from "./portal-nav";
import { Emph, H2, Tick } from "./site-sections";
import { cx } from "./ui";

/**
 * The app, shown on the website: a tab bar like the app's own, a real screen in a phone frame, and three points
 * for each. Tabs follow the standard pattern (arrow keys move between them; the screen changes as you go).
 */
export function AppTour({ tour, className }: { tour: typeof Tour; className?: string }) {
  const [active, setActive] = useState(0);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const id = useId();
  const tab = tour.tabs[active];

  const onKeyDown = (e: KeyboardEvent) => {
    const last = tour.tabs.length - 1;
    const next = e.key === "ArrowRight" ? (active === last ? 0 : active + 1) : e.key === "ArrowLeft" ? (active === 0 ? last : active - 1) : e.key === "Home" ? 0 : e.key === "End" ? last : null;
    if (next === null) return;
    e.preventDefault();
    setActive(next);
    tabRefs.current[next]?.focus();
  };

  return (
    <section aria-labelledby={`${id}-title`} className={cx("grid gap-10 md:grid-cols-[minmax(0,1fr)_20rem] md:items-center md:gap-14 lg:grid-cols-[minmax(0,1fr)_23rem] lg:gap-20", className)}>
      <div className="reveal">
        <div className="eyebrow mb-4">{tour.eyebrow}</div>
        <h2 id={`${id}-title`} className={H2}>
          <span className="block">{tour.title[0]}</span>
          <span className="block text-gold">{tour.title[1]}</span>
        </h2>
        <p className="mt-5 max-w-xl text-lg leading-relaxed text-mute">
          <Emph text={tour.lead} />
        </p>

        {/* The same five tabs, icons and order as the bar at the bottom of the app. */}
        <div role="tablist" aria-label="App screens" onKeyDown={onKeyDown} className="mt-9 grid max-w-md grid-cols-5 border-y border-line">
          {tour.tabs.map((t, i) => {
            const selected = i === active;
            return (
              <button
                key={t.key}
                ref={(el) => {
                  tabRefs.current[i] = el;
                }}
                type="button"
                role="tab"
                id={`${id}-tab-${t.key}`}
                aria-selected={selected}
                aria-controls={`${id}-panel`}
                tabIndex={selected ? 0 : -1}
                onClick={() => setActive(i)}
                className={cx(
                  "relative flex min-h-16 flex-col items-center justify-center gap-1 text-xs font-semibold transition-colors duration-200",
                  selected ? "text-gold" : "text-mute hover:text-bone",
                )}
              >
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  {ICONS[t.key.replace("-", "")]}
                </svg>
                {t.label}
                <span aria-hidden className={cx("absolute inset-x-3 -bottom-px h-0.5 bg-gold transition-opacity duration-200", selected ? "opacity-100" : "opacity-0")} />
              </button>
            );
          })}
        </div>

        <div id={`${id}-panel`} role="tabpanel" aria-labelledby={`${id}-tab-${tab.key}`} tabIndex={0} className="mt-7 min-h-[11.5rem] focus-visible:outline-offset-4">
          <div key={tab.key} className="tour-fade">
            <h3 className="text-xl font-semibold leading-snug text-bone sm:text-2xl">{tab.title}</h3>
            <ul className="mt-4 space-y-3">
              {tab.points.map((p) => (
                <li key={p} className="flex gap-3.5 text-mute">
                  <Tick className="mt-px" />
                  <span>
                    <Emph text={p} />
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* The phone: the real app screen for the chosen tab. */}
      <div className="relative mx-auto w-[15.5rem] sm:w-[17rem] md:w-full">
        <div aria-hidden className="absolute -inset-x-4 -inset-y-10 -z-10 bg-[radial-gradient(closest-side,color-mix(in_oklab,var(--color-gold)_16%,transparent),transparent)]" />
        <div className="rounded-[2.75rem] border border-line bg-char-2 p-2 shadow-[0_40px_80px_-30px_rgb(0_0_0/0.9)]">
          <div className="relative aspect-[390/844] overflow-hidden rounded-[2.35rem] bg-ink">
            {/* All five screens load together as the section comes into view, so switching tabs is instant. */}
            {tour.tabs.map((t, i) => (
              <Image
                key={t.key}
                src={`/images/app/${t.image}`}
                alt={i === active ? t.alt : ""}
                aria-hidden={i === active ? undefined : true}
                fill
                quality={90}
                sizes="(min-width: 1024px) 23rem, (min-width: 768px) 20rem, 17rem"
                className={cx("object-cover object-top transition-opacity duration-300 motion-reduce:transition-none", i === active ? "opacity-100" : "opacity-0")}
              />
            ))}
          </div>
        </div>
        <p className="mt-4 text-center text-xs text-faint">Demo account shown</p>
      </div>
    </section>
  );
}
