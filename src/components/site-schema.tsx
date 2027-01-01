import { pageDescriptions, social } from "@/content/site";
import { publicBaseUrl } from "@/lib/url";

/**
 * Tells Google who runs the site (structured data), so searches for Coached by ABZ can show the name, logo and
 * social profiles properly. Facts only: no prices, reviews or ratings until there are real ones.
 */
export function SiteSchema() {
  const base = publicBaseUrl() ?? "http://localhost:3000";
  const org = `${base}/#organization`;
  const sameAs = [
    social.instagram && `https://www.instagram.com/${social.instagram}`,
    social.youtube && `https://www.youtube.com/@${social.youtube}`,
  ].filter(Boolean);
  const data = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": org,
        name: "Coached by ABZ",
        url: `${base}/`,
        logo: `${base}/icon/512`,
        description: pageDescriptions.home,
        ...(sameAs.length ? { sameAs } : {}),
      },
      { "@type": "WebSite", "@id": `${base}/#website`, name: "Coached by ABZ", url: `${base}/`, publisher: { "@id": org } },
      {
        "@type": "Service",
        "@id": `${base}/coaching#service`,
        name: "Online coaching",
        serviceType: "Online fitness coaching",
        url: `${base}/coaching`,
        description: pageDescriptions.coaching,
        provider: { "@id": org },
      },
    ],
  };
  // "<" is escaped so nothing in the text can ever close the script tag early.
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}
