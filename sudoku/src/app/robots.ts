import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo";

/** Search and AI crawlers named explicitly so none of them assumes a block. */
const BOTS = [
  "Googlebot",
  "Googlebot-Image",
  "Google-Extended",
  "Bingbot",
  "DuckDuckBot",
  "Applebot",
  "Applebot-Extended",
  "GPTBot",
  "OAI-SearchBot",
  "ChatGPT-User",
  "ClaudeBot",
  "Claude-SearchBot",
  "PerplexityBot",
  "DeepSeekBot",
  "meta-externalagent",
  "facebookexternalhit",
  "Twitterbot",
  "LinkedInBot",
];

export default function robots(): MetadataRoute.Robots {
  return {
    // Private routes stay crawlable so Google can read their noindex tag.
    rules: [
      { userAgent: "*", allow: "/" },
      ...BOTS.map((bot) => ({ userAgent: bot, allow: "/" })),
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
