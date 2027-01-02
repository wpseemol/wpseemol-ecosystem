import { RouteTransition } from "@/components/RouteTransition";
import { SiteTracker } from "@/components/SiteTracker";
import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, JetBrains_Mono, Manrope } from "next/font/google";
import { AuthProvider } from "@/components/AuthProvider";
import { StoreProvider } from "@/components/StoreProvider";
import { ThemeBootScript } from "@/components/ThemeBootScript";
import { ThemeProvider } from "@/components/ThemeProvider";
import { BRAND_KEYWORDS, CREATOR_NAME, PORTFOLIO_URL, appJsonLd } from "@/lib/brand-seo";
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

const site = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://sketch.wpseemol.com"
).replace(/\/+$/, "");

const jsonLd = appJsonLd({
  url: site,
  name: "wpSketch by wpseemol",
  description: "Free online photo editor in your browser: layers, filters, vectors, templates and export \u2014 no install. Built by Seemol Chakroborti (wpseemol).",
  category: "MultimediaApplication",
  alternateName: ["wp Sketch", "Seemol Sketch", "wpseemol Sketch", "wpseemol photo editor", "wpseemol online photoshop"],
});

export const metadata: Metadata = {
  metadataBase: new URL(site),
  title: {
    default: "wpSketch — Free Online Photo Editor & Sketch Tool with Layers | wpseemol",
    template: "%s | wpSketch — free online photo editor",
  },
  description:
    "wpSketch is a free online photo editor and sketch tool: layers, brushes, filters, vector shapes, templates and PNG / JPEG export in your browser. No install, no sign-up — a free Photoshop alternative by wpseemol.",
  applicationName: "wpSketch",
  keywords: [...["wpSketch", "wp sketch", "wpsketch", "sketch.wpseemol.com", "free online photo editor", "online photo editor", "photo editor online", "online sketch tool", "online drawing app", "sketch online free", "online image editor", "image editor in browser", "edit photos online", "online graphic editor", "photo editor with layers", "free photoshop alternative", "online photoshop", "photopea alternative", "wpseemol photo editor"], ...BRAND_KEYWORDS],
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
  manifest: "/manifest.webmanifest",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#eef2fa" },
    { media: "(prefers-color-scheme: dark)", color: "#07090f" },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
};

const themeBoot = `(function(){try{var k='photoshop-theme';var t=localStorage.getItem(k);if(t!=='light'&&t!=='dark'){t=window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}var r=document.documentElement;r.classList.toggle('dark',t==='dark');r.style.colorScheme=t}catch(e){}})();`;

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
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        <ThemeBootScript code={themeBoot} />
      </head>
      <body className="h-full overflow-hidden bg-ink font-sans text-body">
        <StoreProvider>
          <ThemeProvider>
            <AuthProvider>
              <RouteTransition className="h-full">{children}</RouteTransition>
              <SiteTracker app="photoshop" level="wpseemol" />
            </AuthProvider>
          </ThemeProvider>
        </StoreProvider>
      </body>
    </html>
  );
}
