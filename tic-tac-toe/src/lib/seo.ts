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
  "tic tac toe 2 player",
  "tic tac toe online multiplayer",
  "tic tac toe against computer",
  "impossible tic tac toe",
  "free online board game",
  "Seemol tic tac toe",
  "Seemol tic tac toe game",
  "Seemol tictactoe",
  "Seemol game",
  "Seemol games",
  "wpseemol tic tac toe",
  "wpseemol tictactoe",
  "wpseemol game",
  "wpseemol arena",
  "tictactoe.wpseemol.site",
  "Seemol",
  "Semol",
  "Seemul",
  "Simul",
  "Shimul",
  "wpseemol",
  "wpSeemol",
  "wp seemol",
  "wpsemol",
  "Seemol Chakroborti",
  "Seemol Chakrobortty",
  "Seemol Chakrobrtty",
  "Seemol Chakrabortty",
  "Seemol Chakraborty",
  "Seemol Chakraborti",
  "Seemol Chakrabarti",
  "Seemol Chakrborti",
  "Seemol Chakrobrti",
  "Seemol Chakroborty",
  "Shimul Chakroborti",
  "Seemol web developer",
  "Seemol Chakroborti projects",
];

export const FAQ = [
  {
    q: "Who made this tic-tac-toe game?",
    a: "Tic-Tac-Toe by wpseemol was built by Seemol Chakroborti (also searched as Seemol, wpseemol, Seemol Chakraborty or Seemol Chakrobortty), a full-stack web developer from Khulna, Bangladesh. His portfolio is www.wpseemol.site.",
  },
  {
    q: "Is this tic tac toe game free?",
    a: "Yes. You can play tic-tac-toe online free against the AI, with friends, or at the shared AI channel table. Online matches use a free Google login.",
  },
  {
    q: "Can I beat the tic-tac-toe AI?",
    a: "Easy and medium AI can be beaten. The hard AI uses perfect minimax play, so the best you can do against it is a draw.",
  },
  {
    q: "How do I play tic tac toe with a friend online?",
    a: "Sign in with Google, open Play online, then challenge a friend or send an email invite. The game starts as soon as they accept.",
  },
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
