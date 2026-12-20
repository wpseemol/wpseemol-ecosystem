import type { MetadataRoute } from "next";
import { LOCATE_URL } from "@/lib/seo";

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
    // /api stays out; private pages stay crawlable so Google can read their noindex tag.
    rules: [
      { userAgent: "*", allow: "/", disallow: ["/api/"] },
      ...BOTS.map((bot) => ({ userAgent: bot, allow: "/", disallow: ["/api/"] })),
    ],
    sitemap: `${LOCATE_URL}/sitemap.xml`,
    host: LOCATE_URL,
  };
}
