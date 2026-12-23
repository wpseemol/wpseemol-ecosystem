import { RouteTransition } from "@/components/RouteTransition";
import { SiteTracker } from "@/components/SiteTracker";
import type { Metadata } from "next";
import { AuthProvider } from "@/components/AuthProvider";
import { SiteHeader } from "@/components/SiteHeader";
import "./globals.css";
import "./ads.css";
import "./page-transition.css";

const site = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://social.wpseemol.site"
).replace(/\/+$/, "");

export const metadata: Metadata = {
  metadataBase: new URL(site),
  title: {
    default: "Social | wpseemol",
    template: "%s | Social",
  },
  description: "Posts, likes, and comments — chat and calls coming later.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <head>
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
