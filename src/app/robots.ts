import type { MetadataRoute } from "next";
import { publicBaseUrl } from "@/lib/url";

// Search engines: index the public website, keep out of the portal, login pages and API.
export default function robots(): MetadataRoute.Robots {
  const base = publicBaseUrl() ?? "https://coachedbyabz.com";
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/app", "/coach", "/api", "/login", "/forgot", "/reset", "/invite", "/setup", "/splash"] }],
    sitemap: `${base}/sitemap.xml`,
  };
}
