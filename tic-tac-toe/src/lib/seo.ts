import type { Metadata } from "next";
import { BRAND_KEYWORDS, CREATOR_FACTS } from "@/lib/brand-seo";

export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://tictactoe.wpseemol.site"
).replace(/\/+$/, "");

export { PERSON_ID, PORTFOLIO_URL } from "@/lib/brand-seo";

export const SITE_NAME = "Tic Tac Toe by WPSeemol";
export const DEFAULT_TITLE =
  "Play Tic Tac Toe Online Free — XO Game vs Computer or Friends";
export const DEFAULT_DESCRIPTION =
  "Free online Tic Tac Toe (XO game) in your browser: play vs the computer AI, two player with friends, or multiplayer online — no download. Created by Seemol Chakroborti (WPSeemol).";

/** Product keywords from root KEYWORDS.md (Tic Tac Toe subdomain), then US / UK names and typos. */
export const KEYWORDS = Array.from(
  new Set([
    "Tic Tac Toe",
    "TicTacToe",
    "Online Tic Tac Toe",
    "Tic Tac Toe Game",
    "Play Tic Tac Toe Online",
    "Free Tic Tac Toe",
    "XO Game",
    "X and O Game",
    "Two Player Tic Tac Toe",
    "Tic Tac Toe Multiplayer",
    "Tic Tac Toe for Kids",
    "Play XO Online",
    "Classic Tic Tac Toe",
    "Tic Tac Toe AI",
    "Tic Tac Toe vs Computer",
    "Tic Tac Toe Without Download",
    "Browser Tic Tac Toe Game",
    "Free Online XO Game",
    "tic-tac-toe",
    "unbeatable tic tac toe AI",
    "how to win tic tac toe",
    "tic tac toe strategy",
    "noughts and crosses",
    "noughts and crosses online",
    "Xs and Os",
    "OXO game",
    "tik tak toe",
    "tic tak toe",
    "tictactoe.wpseemol.site",
    ...BRAND_KEYWORDS,
  ]),
);

export const FAQ = [
  {
    q: "Is this tic tac toe game free?",
    a: "Yes. Play tic-tac-toe online free against the AI, with friends, or at the shared AI channel table. Playing the AI needs no account; online matches use a free Google login.",
  },
  {
    q: "Can I beat the tic-tac-toe AI?",
    a: "Easy and medium AI can be beaten. The hard AI uses perfect minimax play, so the best result against it is a draw — practise the corner opening and forks on easy first.",
  },
  {
    q: "How do you always win (or never lose) at tic tac toe?",
    a: "Start in a corner. If your opponent doesn't answer in the centre, you can usually build a fork — two lines of two at once — and they can only block one. When you play second, take the centre after a corner opening and block every line of two. Perfect play from both sides is always a draw.",
  },
  {
    q: "Is tic-tac-toe the same as noughts and crosses?",
    a: "Yes. Americans say tic-tac-toe, players in the UK, Ireland, Australia and New Zealand say noughts and crosses, and others call it Xs and Os or OXO. The 3×3 rules are the same, so this board works for every name.",
  },
  {
    q: "How do I play tic tac toe with a friend online?",
    a: "Sign in with Google, open Play online, then challenge a friend or send an email invite. The game starts as soon as they accept, on phone or desktop.",
  },
  {
    q: "Who made this tic-tac-toe game?",
    a: "Tic Tac Toe by WPSeemol was created by Seemol Chakroborti (সীমল চক্রবর্তী), known online as WPSeemol — a full-stack web developer from Khulna, Bangladesh who works remotely with clients in the US, UK and Europe. Portfolio: www.wpseemol.site.",
  },
  ...CREATOR_FACTS.slice(1),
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
