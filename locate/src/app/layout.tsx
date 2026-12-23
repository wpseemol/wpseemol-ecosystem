import { PageAds } from "@/components/PageAds";
import { RouteTransition } from "@/components/RouteTransition";
import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, JetBrains_Mono, Manrope } from "next/font/google";
import { AuthProvider } from "@/components/AuthProvider";
import { MobileTabBar } from "@/components/mobile-tab-bar";
import { SiteHeader } from "@/components/site-header";
import { ThemeProvider } from "@/components/theme-provider";
import {
  DEFAULT_DESCRIPTION,
  DEFAULT_TITLE,
  KEYWORDS,
  LOCATE_URL,
  NAME_SPELLINGS,
  PERSON_ID,
  PORTFOLIO_URL,
  SITE_NAME,
} from "@/lib/seo";
import "./globals.css";
import "./ads.css";
import "./page-transition.css";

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

export const metadata: Metadata = {
  metadataBase: new URL(LOCATE_URL),
  title: {
    default: DEFAULT_TITLE,
    template: "%s | Locate by wpSeemol",
  },
  description: DEFAULT_DESCRIPTION,
  applicationName: SITE_NAME,
  authors: [
    { name: "Seemol Chakroborti", url: PORTFOLIO_URL },
    { name: "wpseemol", url: PORTFOLIO_URL },
  ],
  creator: "Seemol Chakroborti",
  publisher: "wpSeemol",
  keywords: KEYWORDS,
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
  appleWebApp: {
    capable: true,
    title: "Locate",
    statusBarStyle: "black-translucent",
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "/",
    siteName: SITE_NAME,
    title: DEFAULT_TITLE,
    description: DEFAULT_DESCRIPTION,
  },
  twitter: {
    card: "summary_large_image",
    title: DEFAULT_TITLE,
    description: DEFAULT_DESCRIPTION,
    site: "@wpseemol",
    creator: "@wpseemol",
  },
  other: {
    "application-name": "Locate",
    "apple-mobile-web-app-title": "Locate",
    llms: `${LOCATE_URL}/llms.txt`,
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

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": `${LOCATE_URL}/#website`,
      url: LOCATE_URL,
      name: SITE_NAME,
      alternateName: [
        "Locate",
        "Seemol Locate",
        "wpseemol Locate",
        "wpseemol location search",
        "Seemol location finder",
      ],
      description: DEFAULT_DESCRIPTION,
      inLanguage: "en",
      publisher: { "@id": PERSON_ID },
    },
    {
      "@type": "WebApplication",
      "@id": `${LOCATE_URL}/#app`,
      name: SITE_NAME,
      url: LOCATE_URL,
      description: DEFAULT_DESCRIPTION,
      image: `${LOCATE_URL}/opengraph-image`,
      applicationCategory: "UtilitiesApplication",
      applicationSubCategory: "Location finder",
      operatingSystem: "Web",
      browserRequirements: "Requires a browser with Geolocation support",
      featureList: [
        "Find my current location on a map",
        "GPS latitude and longitude",
        "Reverse geocoding to a full street address",
        "One-tap copy of address fields for checkout and delivery forms",
      ],
      isAccessibleForFree: true,
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
      author: { "@id": PERSON_ID },
      creator: { "@id": PERSON_ID },
    },
    {
      "@type": "Person",
      "@id": PERSON_ID,
      name: "Seemol Chakroborti",
      alternateName: NAME_SPELLINGS.filter((n) => n !== "Seemol Chakroborti"),
      jobTitle: "Full-Stack Web Developer",
      address: {
        "@type": "PostalAddress",
        addressLocality: "Khulna",
        addressCountry: "BD",
      },
      url: PORTFOLIO_URL,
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
        <link rel="author" href={PORTFOLIO_URL} />
        <link rel="me" href="https://github.com/wpseemol" />
        <link rel="alternate" type="text/plain" title="LLMs.txt" href="/llms.txt" />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </head>
      <body className="flex min-h-full flex-col touch-manipulation bg-ink font-sans text-body">
        <ThemeProvider>
          <AuthProvider>
            <SiteHeader />
            <RouteTransition>{children}</RouteTransition>
            <div
              aria-hidden
              className="h-[calc(4.25rem+env(safe-area-inset-bottom))] shrink-0 lg:hidden"
            />
            <MobileTabBar />
            <PageAds hideOn={["/", "/get-location", "/places"]} />
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
