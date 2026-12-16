export type Difficulty = "EASY" | "MEDIUM" | "HARD";

export type CellValue = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;

/** Length-81 board; 0 = empty. */
export type Grid = CellValue[];

export type NotesGrid = number[][];

export const DIFFICULTIES: Difficulty[] = ["EASY", "MEDIUM", "HARD"];

export const CLUE_TARGETS: Record<Difficulty, { min: number; max: number }> = {
  EASY: { min: 40, max: 46 },
  MEDIUM: { min: 30, max: 36 },
  HARD: { min: 22, max: 28 },
};

export function emptyGrid(): Grid {
  return Array.from({ length: 81 }, () => 0 as CellValue);
}

export function emptyNotes(): NotesGrid {
  return Array.from({ length: 81 }, () => []);
}

export function gridToString(grid: Grid): string {
  return grid.map((n) => String(n)).join("");
}

export function stringToGrid(s: string): Grid {
  const g = emptyGrid();
  for (let i = 0; i < 81; i++) {
    const n = Number(s[i] ?? 0);
    g[i] = (n >= 0 && n <= 9 ? n : 0) as CellValue;
  }
  return g;
}

export function nextDifficulty(d: Difficulty): Difficulty {
  if (d === "EASY") return "MEDIUM";
  if (d === "MEDIUM") return "HARD";
  return "HARD";
}

export function monthKey(date = new Date()): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}
