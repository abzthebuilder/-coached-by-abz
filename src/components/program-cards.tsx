import { PROGRAMS } from "@/content/programs";
import type { SiteLinks } from "@/lib/settings";
import { H2, Tick } from "./site-sections";
import { cx } from "./ui";

/** Your programmes with what's included. No prices: each button opens the application with that programme chosen. */
export function ProgramCards({ links }: { links: SiteLinks }) {
  return (
    <div className="space-y-6">
      {PROGRAMS.map((p, i) => {
        const lead = i === 0; // The first programme gets the solid gold button; the rest are outlined.
        return (
          <article
            key={p.key}
            aria-labelledby={`programme-${p.key}`}
            className={cx(
              "reveal grid gap-8 border px-5 py-7 sm:p-10 lg:grid-cols-[1fr_1.5fr] lg:grid-rows-[auto_1fr] lg:gap-x-14",
              lead ? "border-gold/70 bg-char" : "border-line",
            )}
          >
            {/* A size container, so the name can scale to the space it has (a word like TRANSFORMATION is about
                6.7 times as wide as its font size and can't wrap). */}
            <div className="@container min-w-0">
              {p.badge && <div className="text-xs font-semibold uppercase tracking-[0.2em] text-gold">{p.badge}</div>}
              <h3 id={`programme-${p.key}`} className="heading mt-3 text-[min(2.5rem,14.5cqi)] leading-none min-[360px]:text-[min(2.75rem,14.5cqi)] sm:text-[min(3.75rem,14.5cqi)]">
                <span className="sr-only">ABZ </span>
                {p.name}
              </h3>
              <div className="mt-3 text-lg text-mute">{p.months} months</div>
            </div>
            <div className="lg:col-start-2 lg:row-span-2 lg:row-start-1">
              {p.includes && (
                <p className="mb-4 text-bone">
                  Everything in {p.includes}, <strong className="text-gold">plus:</strong>
                </p>
              )}
              <ul className="grid gap-x-10 sm:grid-cols-2">
                {p.features.map((f) => (
                  <li key={f} className="flex gap-3 border-t border-line py-3 text-[15px] text-mute">
                    <Tick className="-mt-px" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
            </div>
            <a
              href={links.applyExternal ? links.applyUrl : `/apply?program=${p.key}`}
              {...(links.applyExternal ? { target: "_blank", rel: "noopener noreferrer" } : {})}
              className={cx(
                "press inline-flex min-h-14 items-center justify-center rounded-xl px-6 font-semibold lg:self-end",
                lead ? "bg-gold text-ink hover:bg-gold-bright" : "border border-gold/70 text-gold hover:bg-gold hover:text-ink",
              )}
            >
              Apply for {p.name}
            </a>
          </article>
        );
      })}
    </div>
  );
}

/** The programmes section, used on the home and coaching pages. */
export function ProgramsSection({ links, className }: { links: SiteLinks; className?: string }) {
  return (
    <section id="programmes" aria-labelledby="programmes-title" className={cx("scroll-mt-24", className)}>
      <h2 id="programmes-title" className={H2}>
        Choose your programme
      </h2>
      <p className="mt-5 max-w-2xl text-lg leading-relaxed text-mute">
        <strong className="font-semibold text-bone">
          Every programme includes my premium coaching app, a plan built for you, and weekly check-ins and 1:1 calls with me.
        </strong>{" "}
        Pick the one
        that fits your goals and apply. I&apos;ll go through everything with you personally before you start.
      </p>
      <div className="mt-10">
        <ProgramCards links={links} />
      </div>
    </section>
  );
}
