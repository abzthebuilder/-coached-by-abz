import { CtaButtons, GymPhoto } from "@/components/site-chrome";
import { Rows } from "@/components/site-sections";
import { getSiteLinks } from "@/lib/settings";
import { pageDescriptions, photos, steps } from "@/content/site";

export const metadata = { title: "Get started", description: pageDescriptions.getStarted, alternates: { canonical: "/get-started" } };

export default async function GetStarted() {
  const links = await getSiteLinks();
  return (
    <div className="mx-auto max-w-3xl px-4 pb-16 pt-10 md:pt-20">
      <h1 className="heading text-[3.25rem] sm:text-7xl">Ready when you are</h1>
      <p className="mt-5 text-lg leading-relaxed text-mute">
        <strong className="font-semibold text-bone">Online coaching starts with a short application</strong> so I can understand
        your goals, your training history and your schedule. I&apos;ll get back to you personally.
      </p>
      <GymPhoto photo={photos.banner} optional priority className="-mx-4 mt-8 aspect-[4/5] sm:mx-0 sm:aspect-[3/2]" sizes="(min-width: 768px) 768px, 100vw" />
      <div className="mt-10">
        <Rows items={steps} numbered as="ol" headingAs="h2" />
      </div>
      <CtaButtons links={links} secondary={{ href: "/login", label: "Client Login" }} className="mt-10" />
      <p className="mt-6 text-sm text-faint">Already a client? Use Client Login to open your portal.</p>
    </div>
  );
}
