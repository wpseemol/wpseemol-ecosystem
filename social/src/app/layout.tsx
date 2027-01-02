import { RouteTransition } from "@/components/RouteTransition";
import { SiteTracker } from "@/components/SiteTracker";
import type { Metadata } from "next";
import { AuthProvider } from "@/components/AuthProvider";
import { SiteHeader } from "@/components/SiteHeader";
import { BRAND_KEYWORDS, CREATOR_NAME, PORTFOLIO_URL, appJsonLd } from "@/lib/brand-seo";
import "./globals.css";
import "./ads.css";
import "./page-transition.css";

const site = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://social.wpseemol.com"
).replace(/\/+$/, "");

const jsonLd = appJsonLd({
  url: site,
  name: "Social by wpseemol",
  description: "A small, fast social network: share posts, like and comment. Built by Seemol Chakroborti (wpseemol).",
  category: "SocialNetworkingApplication",
  alternateName: ["Seemol Social", "wpseemol Social"],
});

export const metadata: Metadata = {
  metadataBase: new URL(site),
  title: {
    default: "Social | wpseemol",
    template: "%s | Social",
  },
  description: "Posts, likes, and comments — chat and calls coming later.",
  keywords: [...["social network", "share posts", "small social network", "Next.js social app", "Seemol social", "wpseemol social", "social.wpseemol.com"], ...BRAND_KEYWORDS],
  authors: [{ name: CREATOR_NAME, url: PORTFOLIO_URL }],
  creator: CREATOR_NAME,
  publisher: CREATOR_NAME,
  alternates: { canonical: "/" },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  verification: {
    // Public Search Console token (the `content` value only), safe to expose.
    google:
      (process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION || "")
        .replace(/^google-site-verification\s*=\s*/i, "")
        .trim() || "iiwq8sR51I1WjYnqPQHj2fUnBqw2fnLp6mAnb-Klxlc",
  },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin=""
        />
        <link
          href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&family=IBM+Plex+Sans:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <AuthProvider>
          <div className="shell">
            <SiteHeader />
            <main>
              <RouteTransition>{children}</RouteTransition>
              <SiteTracker app="social" level="social" />
            </main>
          </div>
        </AuthProvider>
      </body>
    </html>
  );
}
