import { ProgramsSection } from "@/components/program-cards";
import { ResultsSection } from "@/components/results-section";
import { CtaButtons, GymPhoto, hasPhoto } from "@/components/site-chrome";
import { Columns, FitCheck, H2, PointList, Rows } from "@/components/site-sections";
import { cx } from "@/components/ui";
import { getSiteLinks } from "@/lib/settings";
import { appTour, audiences, expectations, faqs, fit, pageDescriptions, photos, services } from "@/content/site";
import { AppTour } from "@/components/app-tour";

export const metadata = { title: "Coaching", description: pageDescriptions.coaching, alternates: { canonical: "/coaching" } };

export default async function Coaching() {
  const links = await getSiteLinks();
  return (
    <div className="mx-auto max-w-6xl px-4 pb-16 pt-10 md:pb-24 md:pt-20">
      <h1 className="heading text-[3.5rem] sm:text-7xl">Online coaching</h1>
      <p className="mt-5 max-w-2xl text-lg leading-relaxed text-soft">
        <strong className="font-semibold text-bone">
          A plan built for you, a coach who keeps you accountable and an app that shows you it&apos;s working.
        </strong>{" "}
        All on your own schedule, wherever you train.
      </p>

      <section className={cx("mt-14 md:mt-20", hasPhoto(photos.gym) ? "grid gap-10 md:grid-cols-2 md:gap-16" : "max-w-2xl")}>
        <GymPhoto photo={photos.gym} optional priority className="-mx-4 aspect-[4/5] md:mx-0 md:aspect-auto md:min-h-[560px]" />
        <div className="reveal md:py-4">
          <h2 className={H2}>What you get</h2>
          <p className="mt-4 text-lg font-medium text-gold sm:text-xl">{services.online.tagline}</p>
          <PointList points={services.online.points} className="mt-8" />
          <a
            href="#programmes"
            className="mt-6 inline-flex min-h-11 items-center font-semibold text-bone underline decoration-gold/60 underline-offset-8 hover:text-gold"
          >
            Choose your programme
          </a>
        </div>
      </section>

      <AppTour tour={appTour} className="mt-20 md:mt-28" />

      <FitCheck fit={fit} className="mt-20 md:mt-28" />

      <ProgramsSection links={links} className="mt-20 md:mt-28" />

      <ResultsSection className="mt-20 px-0 py-0 md:mt-28 md:py-0" />

      <section className="mt-20 grid gap-8 md:mt-28 md:grid-cols-[1fr_1.35fr] md:gap-16">
        <h2 className={H2}>Who it&apos;s for</h2>
        <div className="reveal">
          <Rows items={audiences} />
        </div>
      </section>

      <section className="mt-20 md:mt-28">
        <h2 className={H2}>What you can expect</h2>
        <Columns items={expectations} className="reveal mt-10 lg:grid-cols-4" />
      </section>

      <section className="mt-20 grid gap-8 md:mt-28 md:grid-cols-[1fr_1.35fr] md:gap-16">
        <h2 className={H2}>Questions</h2>
        <div className="divide-y divide-line border-y border-line">
          {faqs.map((f) => (
            <details key={f.q} className="group">
              <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-6 py-5 text-lg font-medium hover:text-gold [&::-webkit-details-marker]:hidden">
                {f.q}
                <svg aria-hidden viewBox="0 0 16 16" className="h-4 w-4 shrink-0 text-gold transition-transform duration-200 group-open:rotate-45" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
                  <path d="M8 2v12M2 8h12" />
                </svg>
              </summary>
              <p className="max-w-xl pb-6 leading-relaxed text-soft">{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      <CtaButtons links={links} className="mt-14" />
    </div>
  );
}
