import type { Metadata } from "next";
import { SudokuGame } from "@/components/sudoku/SudokuGame";

export const metadata: Metadata = {
  title: "Play Sudoku Online — Easy, Medium & Hard Championship",
  description:
    "Play server-verified Easy, Medium, and Hard Sudoku boards with Notes mode, 3-mistake fair-play limit, and live Monthly & Yearly Championship leaderboards.",
  alternates: { canonical: "/play" },
  openGraph: {
    title: "Play Sudoku Online — Easy, Medium & Hard Championship | wpseemol",
    description:
      "Server-verified Sudoku boards, 3-mistake disqualification, Monthly & Yearly Champions, and Winner Ad rewards.",
    url: "/play",
  },
  twitter: {
    card: "summary_large_image",
    title: "Play Sudoku Online — Easy, Medium & Hard Championship | wpseemol",
    description:
      "Server-verified Sudoku boards, 3-mistake disqualification, Monthly & Yearly Champions, and Winner Ad rewards.",
  },
};

export default function PlayPage() {
  return <SudokuGame />;
}
