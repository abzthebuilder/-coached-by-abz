import Link from "next/link";
import { ProgramsSection } from "@/components/program-cards";
import { CtaButtons, GymPhoto, hasPhoto } from "@/components/site-chrome";
import { Columns, H2, PointList, Rows } from "@/components/site-sections";
import { cx } from "@/components/ui";
import { getSiteLinks } from "@/lib/settings";
import { audiences, expectations, hero, outcomes, photos, services, steps, story } from "@/content/site";

export default async function Home() {
  const links = await getSiteLinks();
  const banner = hasPhoto(photos.banner);
  return (
    <>
      {/* Hero: the photo runs to the edge of the screen and fades into the page. */}
      <section className="relative overflow-hidden">
        <div className="relative h-[46svh] max-h-[460px] min-h-[300px] md:absolute md:inset-y-0 md:right-0 md:h-auto md:max-h-none md:w-[56%]">
          <GymPhoto photo={photos.hero} priority className="h-full" sizes="(min-width: 768px) 56vw, 100vw" />
          <div aria-hidden className="hero-fade absolute inset-0" />
        </div>
        <div className="relative mx-auto max-w-6xl px-4 md:flex md:min-h-[min(calc(100dvh-4rem),50rem)] md:items-center">
          <div className="-mt-24 pb-16 md:mt-0 md:max-w-[25rem] md:py-20 lg:max-w-[34rem]">
            <div className="eyebrow mb-4">{hero.eyebrow}</div>
            <h1 className="heading text-[3.125rem] leading-[0.92]! min-[375px]:text-[3.5rem] sm:text-7xl md:text-[4.25rem] lg:text-[5.75rem]">
              {hero.title.map((t, i) => (
                <span key={t} className={i === hero.title.length - 1 ? "block italic text-gold" : "block"}>
                  {t}
                </span>
              ))}
            </h1>
            <p className="mt-6 max-w-xl text-[17px] leading-relaxed text-mute md:text-lg">{hero.lead}</p>
            <CtaButtons links={links} secondary={{ href: "#programmes", label: "See the programmes" }} className="mt-8" />
          </div>
        </div>
      </section>

      {/* Outcomes */}
      <section className="mx-auto max-w-6xl px-4 pb-14 pt-2 md:py-20">
        <Columns items={outcomes} headingAs="h2" className="reveal lg:grid-cols-4" />
      </section>

      {/* Who it's for */}
      <section className="mx-auto max-w-6xl px-4 py-14 md:py-24">
        <div className="grid gap-10 md:grid-cols-[1fr_1.35fr] md:gap-16">
          <div className="reveal">
            <div className="eyebrow mb-4">Who I coach</div>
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
            <div className="eyebrow mb-4">{story.eyebrow}</div>
            <h2 className={H2}>{story.title}</h2>
            <p className="mt-6 leading-relaxed text-mute">{story.paragraphs[0]}</p>
            <p className="mt-4 leading-relaxed text-mute">{story.paragraphs[1]}</p>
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

      <ProgramsSection links={links} className="mx-auto max-w-6xl px-4 pb-16 md:pb-28" />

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
