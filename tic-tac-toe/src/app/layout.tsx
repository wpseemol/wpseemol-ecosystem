import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, JetBrains_Mono, Manrope } from "next/font/google";
import { AuthProvider } from "@/components/AuthProvider";
import { PageAds } from "@/components/PageAds";
import { SiteHeader } from "@/components/SiteHeader";
import { ThemeProvider } from "@/components/ThemeProvider";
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

const site = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://tictactoe.wpseemol.site"
).replace(/\/+$/, "");

export const metadata: Metadata = {
  metadataBase: new URL(site),
  title: {
    default: "TIC-TAC-TOE — play online | wpseemol",
    template: "%s | TIC-TAC-TOE",
  },
  description:
    "Play tic-tac-toe vs AI, challenge friends online, or join the AI channel. Shared wpseemol Google login.",
  applicationName: "TIC-TAC-TOE",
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
    siteName: "TIC-TAC-TOE",
    title: "TIC-TAC-TOE — play online | wpseemol",
    description:
      "Play tic-tac-toe vs AI, challenge friends online, or join the AI channel.",
    url: site,
    images: [
      {
        url: "/og-icon.png",
        width: 512,
        height: 512,
        alt: "TIC-TAC-TOE neon board icon",
      },
    ],
  },
  twitter: {
    card: "summary",
    title: "TIC-TAC-TOE — play online | wpseemol",
    description:
      "Play tic-tac-toe vs AI, challenge friends online, or join the AI channel.",
    images: ["/og-icon.png"],
  },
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
      </head>
      <body
        className="flex min-h-full flex-col bg-ink font-sans text-body"
        data-scroll-behavior="smooth"
      >
        <ThemeProvider>
          <AuthProvider>
            <SiteHeader />
            <main className="flex-1 pb-28 lg:pb-8">{children}</main>
            <PageAds />
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
