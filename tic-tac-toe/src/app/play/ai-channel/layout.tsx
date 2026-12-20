import type { ReactNode } from "react";
import { publicPage } from "@/lib/seo";

export const metadata = publicPage(
  "Tic-Tac-Toe AI Channel — Live Public Table",
  "Join a shared public tic-tac-toe table hosted by the arena AI. Free online tic tac toe game by Seemol (wpseemol).",
  "/play/ai-channel",
);

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
