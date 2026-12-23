import type { Metadata, Viewport } from "next";
import { RouteTransition } from "@/components/RouteTransition";
import { SiteTracker } from "@/components/SiteTracker";
import { Bricolage_Grotesque, JetBrains_Mono, Manrope } from "next/font/google";
import { AuthProvider } from "@/components/AuthProvider";
import { SiteHeader } from "@/components/SiteHeader";
import { ThemeProvider } from "@/components/ThemeProvider";
import {
  DEFAULT_DESCRIPTION,
  DEFAULT_TITLE,
  KEYWORDS,
  PERSON_ID,
  PORTFOLIO_URL,
  SITE_NAME,
  SITE_URL,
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
  metadataBase: new URL(SITE_URL),
  title: {
    default: DEFAULT_TITLE,
    template: "%s | Tic-Tac-Toe by wpseemol",
  },
  description: DEFAULT_DESCRIPTION,
  keywords: KEYWORDS,
  applicationName: SITE_NAME,
  authors: [
    { name: "Seemol Chakroborti", url: PORTFOLIO_URL },
    { name: "wpseemol", url: PORTFOLIO_URL },
  ],
  creator: "Seemol Chakroborti",
  publisher: "wpseemol",
  category: "games",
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
        .trim() || "flqEC-KkJiaEi9Z4s5rN7NNIiRKo2pjtBTiMtBoqy5Y",
  },
  other: {
    llms: `${SITE_URL}/llms.txt`,
  },
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/favicon-96x96.png", type: "image/png", sizes: "96x96" },
      { url: "/icon-192.png", type: "image/png", sizes: "192x192" },
      { url: "/icon-512.png", type: "image/png", sizes: "512x512" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180" }],
  },
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    locale: "en_US",
    title: DEFAULT_TITLE,
    description: DEFAULT_DESCRIPTION,
    url: "/",
  },
  twitter: {
    card: "summary_large_image",
    site: "@wpseemol",
    creator: "@wpseemol",
    title: DEFAULT_TITLE,
    description: DEFAULT_DESCRIPTION,
  },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      url: SITE_URL,
      name: SITE_NAME,
      alternateName: [
        "Seemol Tic-Tac-Toe",
        "wpseemol Tic Tac Toe",
        "TicTacToe wpseemol",
      ],
      description: DEFAULT_DESCRIPTION,
      inLanguage: "en",
      publisher: { "@id": PERSON_ID },
    },
    {
      "@type": ["VideoGame", "WebApplication"],
      "@id": `${SITE_URL}/#game`,
      name: "Tic-Tac-Toe by wpseemol",
      url: SITE_URL,
      description: DEFAULT_DESCRIPTION,
      image: `${SITE_URL}/opengraph-image`,
      applicationCategory: "GameApplication",
      genre: ["Board game", "Puzzle"],
      gamePlatform: "Web browser",
      operatingSystem: "Web",
      playMode: ["SinglePlayer", "MultiPlayer"],
      isAccessibleForFree: true,
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
      author: { "@id": PERSON_ID },
      creator: { "@id": PERSON_ID },
    },
    {
      "@type": "Person",
      "@id": PERSON_ID,
      name: "Seemol Chakroborti",
      alternateName: [
        "Seemol",
        "wpseemol",
        "wpSeemol",
        "Seemol Chakraborty",
        "Seemol Chakrobortty",
        "Seemol Chakrabortty",
        "Seemol Chakrobrtty",
        "Seemol Chakrborti",
        "Shimul Chakroborti",
      ],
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

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#eef2fa" },
    { media: "(prefers-color-scheme: dark)", color: "#07090f" },
  ],
  width: "device-width",
  initialScale: 1,
};

const themeBoot = `(function(){try{var k='tictactoe-theme';var t=localStorage.getItem(k);if(t!=='light'&&t!=='dark'){t=window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}var r=document.documentElement;r.classList.toggle('dark',t==='dark');r.style.colorScheme=t}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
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
      <body
        className="flex min-h-full flex-col bg-ink font-sans text-body"
        data-scroll-behavior="smooth"
      >
        <ThemeProvider>
          <AuthProvider>
            <SiteHeader />
            <main className="flex-1 pb-28 lg:pb-8">
              <RouteTransition>{children}</RouteTransition>
              <SiteTracker app="tictactoe" level="tictactoe" />
            </main>
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
