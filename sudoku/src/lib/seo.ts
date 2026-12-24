import { BRAND_KEYWORDS, CREATOR_FACTS } from "./brand-seo";

export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://sudoku.wpseemol.site"
).replace(/\/+$/, "");

export const SITE_NAME = "Sudoku by wpseemol";

export const DEFAULT_TITLE =
  "Sudoku — Play Free Online · Monthly & Yearly Champions | wpseemol";

export const DEFAULT_DESCRIPTION =
  "Play server-verified Easy, Medium, and Hard Sudoku online free — 3-mistake disqualification, Monthly & Yearly Champions, Free Winner Ad rewards, and first-solver pattern credit. Built by Seemol Chakroborti (wpseemol).";

export const KEYWORDS = [
  "sudoku",
  "sudoku online",
  "free sudoku",
  "play sudoku online free",
  "sudoku championship",
  "monthly sudoku leaderboard",
  "daily sudoku",
  "sudoku puzzles",
  "easy sudoku",
  "medium sudoku",
  "hard sudoku",
  "number puzzle game",
  "how to play sudoku",
  "sudoku rules",
  "Seemol sudoku",
  "wpseemol sudoku",
  "sudoku.wpseemol.site",
  ...BRAND_KEYWORDS,
];

export const SUDOKU_FAQ: { q: string; a: string }[] = [
  {
    q: "Who made this Sudoku game?",
    a: "Sudoku Championship (sudoku.wpseemol.site) was designed and built by Seemol Chakroborti — also known as Seemol and wpseemol (and sometimes spelled Semol or Seemol Chakraborty) — a full-stack web developer whose portfolio is at www.wpseemol.site.",
  },
  {
    q: "How do you play Sudoku and what are the rules?",
    a: "Fill the 9×9 grid with digits 1 through 9 so every row, every column, and every 3×3 box contains each digit exactly once without repeating. Use Notes mode to pencil candidate numbers into empty cells before committing a placement.",
  },
  {
    q: "How does the 3-mistake disqualification rule work?",
    a: "Every placement is checked on the backend server against the verified solution — the answer key is never sent to the browser. Three wrong placements immediately disqualify that run with 0 Championship points, keeping the leaderboard fair.",
  },
  {
    q: "How are Monthly and Yearly Sudoku Champions scored?",
    a: "Ranked solves on Easy, Medium, and Hard tables award Championship points with bonuses for Hard clears, zero-mistake clean sheets, and fast server-timed completions. Using a hint switches that board to unranked practice so ranked standings stay pure.",
  },
  {
    q: "What does the Monthly Sudoku Champion win?",
    a: "Each Monthly Champion unlocks a 30-day Free Winner Ad slot promoted across the wpseemol ecosystem (Locate, Tic-Tac-Toe, Sudoku, and Social), plus permanent Champion badges and first-solver pattern credit on their profile.",
  },
  ...CREATOR_FACTS.slice(1),
];
