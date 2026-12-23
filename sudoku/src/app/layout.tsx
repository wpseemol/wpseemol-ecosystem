import { RouteTransition } from "@/components/RouteTransition";
import { SiteTracker } from "@/components/SiteTracker";
import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, JetBrains_Mono, Manrope } from "next/font/google";
import { ThemeProvider } from "@/components/ThemeProvider";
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

export const metadata: Metadata = {
  metadataBase: new URL(site),
  title: {
    default: "Sudoku — monthly winners & first-solver patterns | wpseemol",
    template: "%s | Sudoku",
  },
  description:
    "Play Sudoku with a 3-mistake limit, difficulty escalation, monthly winners, and first-solver pattern credit.",
};

export const viewport: Viewport = {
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
        <script dangerouslySetInnerHTML={{ __html: themeBoot }} />
      </head>
      <body className="min-h-full bg-ink font-sans text-body">
        <ThemeProvider>
          <RouteTransition>{children}</RouteTransition>
          <SiteTracker app="sudoku" level="wpseemol" />
        </ThemeProvider>
      </body>
    </html>
  );
}
