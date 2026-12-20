import type { ReactNode } from "react";
import { publicPage } from "@/lib/seo";

export const metadata = publicPage(
  "Play Tic-Tac-Toe vs AI — Unbeatable Computer",
  "Play tic tac toe against the computer: easy, medium, or an unbeatable minimax AI. Free tic-tac-toe game by Seemol (wpseemol).",
  "/play/ai",
);

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
