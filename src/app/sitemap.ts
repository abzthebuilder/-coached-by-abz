import type { MetadataRoute } from "next";
import { publicBaseUrl } from "@/lib/url";

// The public pages, for search engines.
export default function sitemap(): MetadataRoute.Sitemap {
  const base = publicBaseUrl() ?? "https://coachedbyabz.com";
  const pages: [string, number][] = [
    ["", 1],
    ["/coaching", 0.9],
    ["/apply", 0.9],
    ["/about", 0.8],
    ["/get-started", 0.7],
    ["/privacy", 0.3],
    ["/terms", 0.3],
  ];
  return pages.map(([path, priority]) => ({ url: `${base}${path}`, changeFrequency: "monthly", priority }));
}
