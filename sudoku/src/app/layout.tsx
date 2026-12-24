import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, JetBrains_Mono, Manrope } from "next/font/google";
import { AuthProvider } from "@/components/AuthProvider";
import { MobileTabBar } from "@/components/MobileTabBar";
import { RouteTransition } from "@/components/RouteTransition";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteTracker } from "@/components/SiteTracker";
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
  process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3006"
).replace(/\/+$/, "");

const jsonLd = appJsonLd({
  url: site,
  name: "Sudoku Championship by wpseemol",
  description:
    "Play verified Easy, Medium, and Hard Sudoku puzzles on the server: 3-mistake disqualification, Monthly & Yearly Champions, Free Winner Ads, and first-solver pattern credit. Built by Seemol Chakroborti (wpseemol).",
  category: "GameApplication",
  alternateName: ["Seemol Sudoku", "wpseemol Sudoku"],
});

export const metadata: Metadata = {
  metadataBase: new URL(site),
  title: {
    default: "Sudoku — Monthly & Yearly Champions | wpseemol",
    template: "%s | Sudoku",
  },
  description:
    "Play server-verified Sudoku with Easy, Medium & Hard tables, 3-mistake disqualification, Monthly & Yearly Champions, and Winner Ad rewards.",
  keywords: [
    ...[
      "sudoku",
      "sudoku online",
      "free sudoku",
      "play sudoku online free",
      "sudoku championship",
      "daily sudoku",
      "sudoku puzzles",
      "easy sudoku",
      "medium sudoku",
      "hard sudoku",
      "sudoku game",
      "number puzzle game",
      "Seemol sudoku",
      "wpseemol sudoku",
      "sudoku.wpseemol.site",
    ],
    ...BRAND_KEYWORDS,
  ],
  applicationName: "Sudoku",
  authors: [{ name: CREATOR_NAME, url: PORTFOLIO_URL }],
  creator: CREATOR_NAME,
  publisher: CREATOR_NAME,
  alternates: { canonical: "/" },
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "Sudoku",
    statusBarStyle: "black-translucent",
  },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/favicon-96x96.png", type: "image/png", sizes: "96x96" },
      { url: "/icon-192.png", type: "image/png", sizes: "192x192" },
      { url: "/icon-512.png", type: "image/png", sizes: "512x512" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
    shortcut: ["/favicon.ico"],
  },
};

export const viewport: Viewport = {
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#eef2fa" },
    { media: "(prefers-color-scheme: dark)", color: "#07090f" },
  ],
};

const themeBoot = `(function(){try{var k='sudoku-theme';var t=localStorage.getItem(k);if(t!=='light'&&t!=='dark'){t='dark'}var r=document.documentElement;r.classList.toggle('dark',t==='dark');r.style.colorScheme=t}catch(e){}})();`;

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
        <script dangerouslySetInnerHTML={{ __html: themeBoot }} />
      </head>
      <body className="min-h-full bg-ink font-sans text-body">
        <ThemeProvider>
          <AuthProvider>
            <SiteHeader />
            <RouteTransition>{children}</RouteTransition>
            <SiteTracker app="sudoku" level="sudoku" />
            <MobileTabBar />
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
