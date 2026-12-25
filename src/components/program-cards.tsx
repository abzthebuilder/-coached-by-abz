import { PROGRAMS } from "@/content/programs";
import type { SiteLinks } from "@/lib/settings";
import { cx } from "./ui";

function Check() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="mt-0.5 h-5 w-5 shrink-0 text-gold" fill="none" stroke="currentColor" strokeWidth="1.8">
      <circle cx="12" cy="12" r="10" />
      <path d="m7.5 12.5 3 3 6-6.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Your programmes with what's included. No prices: each button opens the application with that programme chosen. */
export function ProgramCards({ links }: { links: SiteLinks }) {
  return (
    <div className="grid gap-8 pt-3 md:grid-cols-2 md:gap-6">
      {PROGRAMS.map((p) => (
        <article
          key={p.key}
          aria-labelledby={`programme-${p.key}`}
          className={cx(
            "relative flex flex-col rounded-2xl border bg-ink px-5 pb-5 pt-8",
            p.badge ? "border-gold shadow-[0_0_0_1px_rgba(212,175,55,0.25)]" : "border-gold/50",
          )}
        >
          {p.badge && (
            <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-gold px-4 py-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-ink">
              {p.badge}
            </div>
          )}
          <div className="text-center">
            <div className="text-sm uppercase tracking-[0.3em] text-bone">ABZ</div>
            <h3 id={`programme-${p.key}`} className="heading text-[2.625rem] leading-none sm:text-5xl">
              <span className="sr-only">ABZ </span>
              {p.name}
            </h3>
            <div aria-hidden className="mx-auto my-4 h-px w-12 bg-gold" />
            <div className="text-sm font-semibold uppercase tracking-[0.3em] text-gold">{p.months} months</div>
          </div>
          <div aria-hidden className="my-5 h-px bg-gradient-to-r from-transparent via-gold/60 to-transparent" />
          <ul className="flex-1 space-y-3">
            {p.includes && (
              <li className="flex gap-3 text-sm">
                <Check />
                <span>
                  Everything in {p.includes}, <strong className="text-gold">plus:</strong>
                </span>
              </li>
            )}
            {p.features.map((f) => (
              <li key={f} className="flex gap-3 text-sm text-mute">
                <Check />
                <span>{f}</span>
              </li>
            ))}
          </ul>
          <a
            href={links.applyExternal ? links.applyUrl : `/apply?program=${p.key}`}
            {...(links.applyExternal ? { target: "_blank", rel: "noopener noreferrer" } : {})}
            className={cx(
              "mt-6 inline-flex min-h-12 items-center justify-center rounded-xl px-5 font-semibold",
              p.badge ? "bg-gold text-ink hover:bg-gold-bright" : "border border-gold text-gold hover:bg-gold/10",
            )}
          >
            Apply for {p.name}
          </a>
        </article>
      ))}
    </div>
  );
}

/** The programmes section, used on the home and coaching pages. */
export function ProgramsSection({ links, className }: { links: SiteLinks; className?: string }) {
  return (
    <section id="programmes" aria-labelledby="programmes-title" className={cx("scroll-mt-24", className)}>
      <div className="eyebrow mb-2">Programmes</div>
      <h2 id="programmes-title" className="heading text-[2.625rem] sm:text-5xl">
        Choose your programme
      </h2>
      <p className="mt-3 max-w-2xl text-lg text-mute">
        Every programme includes my premium coaching app, a plan built for you, and weekly check-ins and 1:1 calls with me. Pick the one
        that fits your goals and apply. I&apos;ll go through everything with you personally before you start.
      </p>
      <div className="mt-8">
        <ProgramCards links={links} />
      </div>
    </section>
  );
}
