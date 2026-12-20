import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, JetBrains_Mono, Manrope } from "next/font/google";
import { AuthProvider } from "@/components/AuthProvider";
import { SiteHeader } from "@/components/site-header";
import { ThemeProvider } from "@/components/theme-provider";
import "./globals.css";

const display = Bricolage_Grotesque({
  variable: "--font-display-face",
  subsets: ["latin"],
  display: "swap",
});

const body = Manrope({
  variable: "--font-body",
  subsets: ["latin"],
  display: "swap",
});

const mono = JetBrains_Mono({
  variable: "--font-mono-face",
  subsets: ["latin"],
  display: "swap",
});

const locateUrl = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://locate.wpseemol.site"
).replace(/\/+$/, "");
const portfolioUrl = (
  process.env.NEXT_PUBLIC_WPSEEMOL_URL || "https://www.wpseemol.site"
).replace(/\/+$/, "");

/** Brand + common misspellings so search still finds the site */
const keywords = [
  "locate",
  "gps",
  "latitude",
  "longitude",
  "checkout address",
  "current location",
  "my location",
  "where am i",
  "location search",
  "find my location",
  "my current location now",
  "gps coordinates",
  "lat long finder",
  "latitude longitude finder",
  "address from location",
  "Seemol locate",
  "wpseemol locate",
  "Seemol location search",
  "wpseemol location",
  "wpseemol",
  "wpsemol",
  "Semol",
  "Simul",
  "Shimul",
  "Seemol Chakrborti",
  "seemol chakrborti",
  "wp seemol",
  "wpSeemol",
  "seemol",
  "Seemol Chakroborti",
  "seemol chakroborti",
  "Seemol Chakrobrti",
  "seemol chakrobrti",
  "Seemol Chakrobroti",
  "seemol chakrobroti",
  "Seemol Chakraborty",
  "seemol chakraborty",
  "Seemol Chakraborti",
  "seemol chakraborti",
  "Seemol Chakrabarti",
  "seemol chakrabarti",
  "Seemol Chakrabarty",
  "seemol chakrabarty",
  "Chakroborti",
  "Chakraborty",
  "Chakraborti",
  "Chakrabarti",
  "Chakrobrti",
  "Chakrobroti",
];

export const metadata: Metadata = {
  metadataBase: new URL(locateUrl),
  title: {
    default: "Locate — current location & checkout address | wpSeemol",
    template: "%s | wpSeemol Locate",
  },
  description:
    "Free GPS locate tool by Seemol Chakroborti (wpSeemol): get latitude, longitude, and copy-ready checkout address fields for order forms.",
  applicationName: "Locate",
  authors: [
    { name: "Seemol Chakroborti", url: portfolioUrl },
    { name: "wpSeemol", url: portfolioUrl },
  ],
  creator: "Seemol Chakroborti",
  publisher: "wpSeemol",
  keywords,
  category: "utilities",
  referrer: "origin-when-cross-origin",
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
  alternates: {
    canonical: "/",
  },
  verification: {
    // Public Search Console token (the `content` value only), safe to expose.
    google:
      (process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION || "")
        .replace(/^google-site-verification\s*=\s*/i, "")
        .trim() || "flqEC-KkJiaEi9Z4s5rN7NNIiRKo2pjtBTiMtBoqy5Y",
  },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/icons/icon-16.png", sizes: "16x16", type: "image/png" },
      { url: "/icons/icon-32.png", sizes: "32x32", type: "image/png" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/apple-icon.png", sizes: "180x180", type: "image/png" }],
    shortcut: ["/favicon.ico"],
  },
  manifest: "/site.webmanifest",
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "/",
    siteName: "Locate by wpSeemol",
    title: "Locate — GPS & checkout address | Seemol Chakroborti",
    description:
      "Get lat/lng and copy-paste checkout address fields. Free tool by Seemol Chakroborti (wpSeemol).",
  },
  twitter: {
    card: "summary_large_image",
    title: "Locate — GPS & checkout address | wpSeemol",
    description:
      "Current location lat/lng plus copy-ready checkout fields. By Seemol Chakroborti.",
    site: "@wpseemol",
    creator: "@wpseemol",
  },
  other: {
    "application-name": "Locate",
    "apple-mobile-web-app-title": "Locate",
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#eef2fa" },
    { media: "(prefers-color-scheme: dark)", color: "#07090f" },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

const personId = `${portfolioUrl}/#person`;

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": `${locateUrl}/#website`,
      url: locateUrl,
      name: "Locate by wpSeemol",
      alternateName: ["Seemol Locate", "wpseemol Locate", "wpseemol location search"],
      inLanguage: "en",
      publisher: { "@id": personId },
    },
    {
      "@type": "WebApplication",
      "@id": `${locateUrl}/#app`,
      name: "Locate by wpSeemol",
      url: locateUrl,
      description:
        "Free location search tool: find your current location, GPS latitude and longitude, and copy-ready checkout address fields.",
      image: `${locateUrl}/opengraph-image`,
      applicationCategory: "UtilitiesApplication",
      operatingSystem: "Web",
      isAccessibleForFree: true,
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
      author: { "@id": personId },
      creator: { "@id": personId },
    },
    {
      "@type": "Person",
      "@id": personId,
      name: "Seemol Chakroborti",
      alternateName: ["Seemol", "wpseemol", "Seemol Chakraborty"],
      url: portfolioUrl,
      sameAs: [
        "https://github.com/wpseemol",
        "https://linkedin.com/in/wpseemolme",
        "https://facebook.com/wpseemol",
      ],
    },
  ],
};

const themeBoot = `(function(){try{var k='locate-theme';var t=localStorage.getItem(k);if(t!=='light'&&t!=='dark'){t=window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}var r=document.documentElement;r.classList.toggle('dark',t==='dark');r.style.colorScheme=t}catch(e){}})();`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${display.variable} ${body.variable} ${mono.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBoot }} />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </head>
      <body className="flex min-h-full flex-col touch-manipulation bg-ink font-sans text-body">
        <ThemeProvider>
          <AuthProvider>
            <SiteHeader />
            {children}
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
