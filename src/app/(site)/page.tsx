import Link from "next/link";
import { ProgramsSection } from "@/components/program-cards";
import { ResultsSection } from "@/components/results-section";
import { CtaButtons, GymPhoto, hasPhoto } from "@/components/site-chrome";
import { AppTour } from "@/components/app-tour";
import { Columns, Emph, FitCheck, H2, PointList, Rows } from "@/components/site-sections";
import { SiteSchema } from "@/components/site-schema";
import { cx } from "@/components/ui";
import { getSiteLinks } from "@/lib/settings";
import { appTour, audiences, expectations, fit, hero, photos, services, steps, story } from "@/content/site";

export const metadata = { alternates: { canonical: "/" } };

export default async function Home() {
  const links = await getSiteLinks();
  const banner = hasPhoto(photos.banner);
  return (
    <>
      <SiteSchema />
      {/* Hero: the photo runs to the edge of the screen and fades into the page. */}
      <section className="relative overflow-hidden">
        <div className="relative h-[52svh] max-h-[480px] min-h-[340px] md:absolute md:inset-y-0 md:right-0 md:h-auto md:max-h-none md:w-[56%] md:max-w-[58rem]">
          <GymPhoto photo={photos.hero} priority className="h-full [&_img]:object-[50%_62%] md:[&_img]:object-center" sizes="(min-width: 768px) 56vw, 100vw" />
          <div aria-hidden className="hero-fade absolute inset-0" />
        </div>
        <div className="relative mx-auto max-w-6xl px-4 md:flex md:min-h-[min(calc(100dvh-4rem),58rem)] md:items-center">
          <div className="-mt-14 pb-16 md:mt-0 md:max-w-[21.5rem] md:py-20 lg:max-w-[34rem]">
            <div className="eyebrow mb-4">{hero.eyebrow}</div>
            <h1 className="heading text-[3.125rem] leading-[1.02]! min-[375px]:text-[3.5rem] sm:text-7xl md:text-[3.5rem] lg:text-[5.75rem]">
              {hero.title.map((t, i) => (
                <span key={t} className={i === hero.title.length - 1 ? "-ml-[0.04em] block italic text-gold" : "block"}>
                  {t}
                </span>
              ))}
            </h1>
            <p className="mt-6 max-w-xl text-[17px] leading-relaxed text-soft md:text-lg">
              <Emph text={hero.lead} />
            </p>
            <CtaButtons links={links} secondary={{ href: "#programmes", label: "See the programmes" }} className="mt-8" />
          </div>
        </div>
      </section>

      {/* Who it's for */}
      <section className="mx-auto max-w-6xl px-4 py-14 md:py-24">
        <div className="grid gap-10 md:grid-cols-[1fr_1.35fr] md:gap-16">
          <div className="reveal">
            <h2 className={H2}>Wherever you&apos;re starting from</h2>
          </div>
          <div className="reveal">
            <Rows items={audiences} numbered />
          </div>
        </div>
      </section>

      {/* Story */}
      <section className="bg-char">
        <div className="mx-auto grid max-w-6xl md:grid-cols-2 md:items-center md:gap-16 md:px-4 md:py-24">
          <GymPhoto photo={photos.about} className="aspect-square" />
          <div className="reveal px-4 pb-16 pt-10 md:p-0">
            <h2 className={H2}>{story.title}</h2>
            <p className="mt-6 leading-relaxed text-soft">{story.paragraphs[0]}</p>
            <p className="mt-4 leading-relaxed text-soft">{story.paragraphs[1]}</p>
            <Link
              href="/about"
              className="mt-6 inline-flex min-h-11 items-center font-semibold text-bone underline decoration-gold/60 underline-offset-8 hover:text-gold"
            >
              Read my story
            </Link>
          </div>
        </div>
      </section>

      {/* Online coaching */}
      <section className="mx-auto grid max-w-6xl gap-10 px-4 py-16 md:grid-cols-2 md:gap-16 md:py-28">
        <div className="reveal md:py-4">
          <h2 className={H2}>{services.online.title}</h2>
          <p className="mt-4 text-lg font-medium text-gold sm:text-xl">{services.online.tagline}</p>
          <PointList points={services.online.points} className="mt-8" />
          <a
            href="#programmes"
            className="mt-6 inline-flex min-h-11 items-center font-semibold text-bone underline decoration-gold/60 underline-offset-8 hover:text-gold"
          >
            Choose your programme
          </a>
        </div>
        <GymPhoto photo={photos.online} optional className="-mx-4 aspect-[4/5] md:mx-0 md:aspect-auto md:min-h-[560px]" />
      </section>

      {/* The app, shown rather than described */}
      <div className="bg-char">
        <AppTour tour={appTour} className="mx-auto max-w-6xl px-4 py-16 md:py-28" />
      </div>

      <FitCheck fit={fit} className="mx-auto max-w-6xl px-4 py-16 md:py-28" />

      <ProgramsSection links={links} className="mx-auto max-w-6xl px-4 pb-16 md:pb-28" />

      <ResultsSection className="pt-0 md:pt-0" />

      {/* What to expect */}
      <section className="bg-char">
        <div className="mx-auto max-w-6xl px-4 py-16 md:py-24">
          <h2 className={cx(H2, "max-w-2xl")}>Coaching that keeps you on track</h2>
          <Columns items={expectations} className="reveal mt-10 lg:grid-cols-4" />
        </div>
      </section>

      {/* Getting started */}
      <section className={cx("mx-auto max-w-6xl px-4 pb-16 md:py-28", banner ? "grid gap-10 md:grid-cols-2 md:gap-16" : "pt-16")}>
        <GymPhoto photo={photos.banner} optional className="-mx-4 aspect-[4/5] md:mx-0 md:aspect-auto md:min-h-[640px]" />
        <div className="reveal md:self-center">
          <h2 className={H2}>Three simple steps</h2>
          <div className="mt-8">
            <Rows items={steps} numbered as="ol" />
          </div>
          <CtaButtons links={links} className="mt-10" />
        </div>
      </section>
    </>
  );
}
