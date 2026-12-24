import type { ReactNode } from "react";
import { publicPage } from "@/lib/seo";

export const metadata = publicPage(
  "Play Tic-Tac-Toe Online with Friends",
  "Challenge friends to tic tac toe online or send an email invite. Free multiplayer Tic Tac Toe — no download.",
  "/play/online",
);

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
