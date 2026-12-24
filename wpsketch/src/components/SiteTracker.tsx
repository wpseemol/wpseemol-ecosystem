"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

type Props = {
  /** Analytics id shown in the admin dashboard. */
  app: "wpseemol" | "locate" | "tictactoe" | "social" | "photoshop" | "sudoku";
  /** `X-App-Level` that matches this app's public API key. */
  level: "wpseemol" | "locate" | "tictactoe" | "social" | "sudoku";
};

/**
 * Anonymous page-view counter for the admin dashboard (`POST /v1/track`).
 * Production only (or NEXT_PUBLIC_TRACK_VISITS=1); no cookies, nothing stored
 * in the browser. Identical in every app.
 */
export function SiteTracker({ app, level }: Props) {
  const pathname = usePathname();

  useEffect(() => {
    const enabled =
      process.env.NODE_ENV === "production" ||
      process.env.NEXT_PUBLIC_TRACK_VISITS === "1";
    const base = (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/+$/, "");
    const key = process.env.NEXT_PUBLIC_API_PUBLIC_KEY?.trim();
    if (!enabled || !base || !key || !pathname) return;
    if (navigator.webdriver) return;

    void fetch(`${base}/v1/track`, {
      method: "POST",
      keepalive: true,
      headers: {
        "Content-Type": "application/json",
        "X-App-Level": level,
        "X-Api-Public-Key": key,
      },
      body: JSON.stringify({ app, path: pathname }),
    }).catch(() => {});
  }, [app, level, pathname]);

  return null;
}
