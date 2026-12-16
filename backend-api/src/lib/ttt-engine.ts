export type Cell = "" | "X" | "O";
export type Mark = "X" | "O";

export function parseBoard(raw: string): Cell[] {
  const parts = raw.split(",");
  const cells: Cell[] = [];
  for (let i = 0; i < 9; i++) {
    const p = (parts[i] || "").trim();
    cells.push(p === "X" || p === "O" ? p : "");
  }
  return cells;
}

export function serializeBoard(cells: Cell[]): string {
  return cells.map((c) => c || "").join(",");
}

const LINES = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
] as const;

export function winnerOf(cells: Cell[]): Mark | "draw" | null {
  for (const [a, b, c] of LINES) {
    if (cells[a] && cells[a] === cells[b] && cells[a] === cells[c]) {
      return cells[a] as Mark;
    }
  }
  if (cells.every((c) => c)) return "draw";
  return null;
}

function minimax(
  cells: Cell[],
  ai: Mark,
  human: Mark,
  maximizing: boolean,
): { score: number; index: number } {
  const outcome = winnerOf(cells);
  if (outcome === ai) return { score: 10, index: -1 };
  if (outcome === human) return { score: -10, index: -1 };
  if (outcome === "draw") return { score: 0, index: -1 };

  let best = maximizing
    ? { score: -Infinity, index: -1 }
    : { score: Infinity, index: -1 };

  for (let i = 0; i < 9; i++) {
    if (cells[i]) continue;
    cells[i] = maximizing ? ai : human;
    const result = minimax(cells, ai, human, !maximizing);
    cells[i] = "";
    if (maximizing) {
      if (result.score > best.score) best = { score: result.score, index: i };
    } else if (result.score < best.score) {
      best = { score: result.score, index: i };
    }
  }
  return best;
}

/** Best move for AI mark (perfect play). */
export function bestAiMove(cells: Cell[], ai: Mark): number {
  const human: Mark = ai === "X" ? "O" : "X";
  const copy = [...cells] as Cell[];
  const { index } = minimax(copy, ai, human, true);
  if (index >= 0) return index;
  return cells.findIndex((c) => !c);
}

export function applyMove(
  cells: Cell[],
  index: number,
  mark: Mark,
): { cells: Cell[]; winner: Mark | "draw" | null } | { error: string } {
  if (index < 0 || index > 8) return { error: "Invalid cell." };
  if (cells[index]) return { error: "Cell taken." };
  const next = [...cells] as Cell[];
  next[index] = mark;
  return { cells: next, winner: winnerOf(next) };
}
