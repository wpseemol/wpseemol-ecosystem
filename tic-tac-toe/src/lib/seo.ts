import type { Metadata } from "next";
import { BRAND_KEYWORDS, CREATOR_FACTS } from "@/lib/brand-seo";

export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://tictactoe.wpseemol.site"
).replace(/\/+$/, "");

export { PERSON_ID, PORTFOLIO_URL } from "@/lib/brand-seo";

export const SITE_NAME = "Tic-Tac-Toe by wpseemol";
export const DEFAULT_TITLE =
  "Tic-Tac-Toe Online — Play vs AI or Friends | Seemol (wpseemol)";
export const DEFAULT_DESCRIPTION =
  "Play tic-tac-toe online free: vs an unbeatable AI, against friends, or at the live AI table. A tic tac toe game by Seemol Chakroborti (wpseemol).";

export const KEYWORDS = Array.from(
  new Set([
    "tic tac toe",
    "tic-tac-toe",
    "tictactoe",
    "tic tac toe online",
    "tic tac toe game",
    "play tic tac toe free",
    "tic tac toe vs computer",
    "tic tac toe against computer",
    "tic tac toe with friends",
    "tic tac toe 2 player",
    "tic tac toe online multiplayer",
    "multiplayer tic tac toe",
    "unbeatable tic tac toe AI",
    "impossible tic tac toe",
    "how to win tic tac toe",
    "tic tac toe strategy",
    "tic tac toe tricks",
    "noughts and crosses",
    "noughts and crosses online",
    "play noughts and crosses",
    "noughts and crosses strategy",
    "Xs and Os",
    "x o game",
    "OXO game",
    "three in a row game",
    "tick tack toe",
    "tik tak toe",
    "tic tak toe",
    "taic toc toe",
    "free online board game",
    "Seemol tic tac toe",
    "Seemol tictactoe",
    "wpseemol tic tac toe",
    "wpseemol game",
    "wpseemol arena",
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
    a: "Tic-Tac-Toe by wpseemol was built by Seemol Chakroborti (also searched as Seemol, Semol, wpseemol or Seemol Chakraborty), a full-stack web developer from Khulna, Bangladesh who works remotely with clients in the US, UK and Europe. Portfolio: www.wpseemol.site.",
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
