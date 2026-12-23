import { RouteTransition } from "@/components/RouteTransition";
import { SiteTracker } from "@/components/SiteTracker";
import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, JetBrains_Mono, Manrope } from "next/font/google";
import { AuthProvider } from "@/components/AuthProvider";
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
  process.env.NEXT_PUBLIC_SITE_URL || "https://photoshop.wpseemol.site"
).replace(/\/+$/, "");

export const metadata: Metadata = {
  metadataBase: new URL(site),
  title: {
    default: "Online Photoshop — photo & graphic editor | wpseemol",
    template: "%s | Online Photoshop",
  },
  description:
    "Browser-based multi-layer photo and graphic editor. Raster tools, vectors, templates, and export — part of the wpseemol ecosystem.",
  applicationName: "Online Photoshop",
  manifest: "/manifest.webmanifest",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#eef2fa" },
    { media: "(prefers-color-scheme: dark)", color: "#07090f" },
  ],
  width: "device-width",
  initialScale: 1,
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
        <script dangerouslySetInnerHTML={{ __html: themeBoot }} />
      </head>
      <body className="h-full overflow-hidden bg-ink font-sans text-body">
        <ThemeProvider>
          <AuthProvider>
            <RouteTransition className="h-full">{children}</RouteTransition>
            <SiteTracker app="photoshop" level="wpseemol" />
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
