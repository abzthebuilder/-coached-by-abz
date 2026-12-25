import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import { headingFont } from "../fonts";
import { getSiteLinks } from "@/lib/settings";

export const dynamic = "force-dynamic";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const links = await getSiteLinks();
  return (
    <div className={`site ${headingFont.variable}`}>
      <SiteHeader links={links} />
      <main>{children}</main>
      <SiteFooter links={links} />
    </div>
  );
}
