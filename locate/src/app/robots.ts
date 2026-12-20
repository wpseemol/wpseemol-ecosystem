import type { MetadataRoute } from "next";

const site = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://locate.wpseemol.site"
).replace(/\/+$/, "");

export default function robots(): MetadataRoute.Robots {
  return {
    // Private routes stay crawlable so Google can read their noindex tag.
    rules: [{ userAgent: "*", allow: "/" }],
    sitemap: `${site}/sitemap.xml`,
    host: site,
  };
}
