import { CtaButtons, GymPhoto } from "@/components/site-chrome";
import { Columns } from "@/components/site-sections";
import { getSiteLinks } from "@/lib/settings";
import { outcomes, pageDescriptions, photos, story } from "@/content/site";

export const metadata = { title: "About", description: pageDescriptions.about, alternates: { canonical: "/about" } };

export default async function About() {
  const links = await getSiteLinks();
  return (
    <div className="mx-auto max-w-6xl px-4 pb-16 md:py-20">
      <div className="grid gap-10 md:grid-cols-[1fr_1.1fr] md:items-start md:gap-16">
        <GymPhoto photo={photos.about} priority className="-mx-4 aspect-square md:sticky md:top-24 md:mx-0" />
        <div>
          <h1 className="heading text-5xl sm:text-7xl">{story.title}</h1>
          {story.paragraphs.map((p) => (
            <p key={p} className="mt-5 text-lg leading-relaxed text-mute">
              {p}
            </p>
          ))}
          <p className="mt-6 heading italic text-4xl text-gold">{story.signoff}</p>

          <h2 className="mt-16 heading text-4xl sm:text-[2.75rem]">What I help clients do</h2>
          <Columns items={outcomes} className="mt-8" />
          <CtaButtons links={links} secondary={{ href: "/coaching#programmes", label: "See the programmes" }} className="mt-12" />
        </div>
      </div>
    </div>
  );
}
