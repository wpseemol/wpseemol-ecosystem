import type { Metadata } from "next";

export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://tictactoe.wpseemol.site"
).replace(/\/+$/, "");

export const PORTFOLIO_URL = (
  process.env.NEXT_PUBLIC_WPSEEMOL_URL || "https://www.wpseemol.site"
).replace(/\/+$/, "");

/** Same @id the portfolio uses, so Google merges both sites into one Person. */
export const PERSON_ID = `${PORTFOLIO_URL}/#person`;

export const SITE_NAME = "Tic-Tac-Toe by wpseemol";
export const DEFAULT_TITLE =
  "Tic-Tac-Toe Online — Play vs AI or Friends | Seemol (wpseemol)";
export const DEFAULT_DESCRIPTION =
  "Play tic-tac-toe online free: vs an unbeatable AI, against friends, or at the live AI table. A tic tac toe game by Seemol Chakroborti (wpseemol).";

export const KEYWORDS = [
  "tic tac toe",
  "tic-tac-toe",
  "tictactoe",
  "tic tac toe online",
  "tic tac toe game",
  "tic tac toe vs computer",
  "tic tac toe with friends",
  "play tic tac toe free",
  "unbeatable tic tac toe AI",
  "multiplayer tic tac toe",
  "noughts and crosses",
  "x o game",
  "tik tak toe",
  "tic tak toe",
  "tick tack toe",
  "taic toc toe",
  "Seemol tic tac toe",
  "Seemol tic tac toe game",
  "wpseemol tic tac toe",
  "wpseemol game",
  "Seemol game",
  "Seemol",
  "Semol",
  "Simul",
  "Shimul",
  "wpseemol",
  "wp seemol",
  "Seemol Chakroborti",
  "Seemol Chakraborty",
  "Seemol Chakrborti",
  "Seemol Chakrobrti",
];

/** Private / per-user screens: keep them out of search results. */
export function privatePage(title: string): Metadata {
  return {
    title,
    robots: { index: false, follow: false },
  };
}

export function publicPage(
  title: string,
  description: string,
  path: string,
): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    // Nested openGraph/twitter replace the root objects, so repeat the shared fields.
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      locale: "en_US",
      title,
      description,
      url: path,
      images: ["/opengraph-image"],
    },
    twitter: {
      card: "summary_large_image",
      site: "@wpseemol",
      creator: "@wpseemol",
      title,
      description,
      images: ["/opengraph-image"],
    },
  };
}
