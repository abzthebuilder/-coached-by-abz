import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import { SkipLink } from "@/components/ui";
import { headingFont } from "../fonts";
import { getSiteLinks } from "@/lib/settings";
import { PageViewBeacon } from "@/components/page-view-beacon";

export const dynamic = "force-dynamic";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const links = await getSiteLinks();
  return (
    <div className={`site ${headingFont.variable}`}>
      <SkipLink />
      <SiteHeader links={links} />
      <main id="main" tabIndex={-1}>
        {children}
      </main>
      <SiteFooter links={links} />
      <PageViewBeacon />
    </div>
  );
}
