import type { Metadata } from "next";
import { SudokuGame } from "@/components/sudoku/SudokuGame";

export const metadata: Metadata = {
  title: "Play",
};

export default function PlayPage() {
  return <SudokuGame />;
}
