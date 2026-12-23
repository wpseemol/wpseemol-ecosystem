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

/** The three winning cells, or null (draw / unfinished). */
export function winningLine(cells: Cell[]): [number, number, number] | null {
  for (const [a, b, c] of LINES) {
    if (cells[a] && cells[a] === cells[b] && cells[a] === cells[c]) return [a, b, c];
  }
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

export type AiDifficulty = "easy" | "medium" | "hard";

function emptyIndexes(cells: Cell[]): number[] {
  const out: number[] = [];
  for (let i = 0; i < 9; i++) if (!cells[i]) out.push(i);
  return out;
}

function randomOf(indexes: number[]): number {
  if (indexes.length === 0) return -1;
  return indexes[Math.floor(Math.random() * indexes.length)]!;
}

/** Immediate winning move for `mark`, or -1. */
function winningMove(cells: Cell[], mark: Mark): number {
  for (const i of emptyIndexes(cells)) {
    const next = [...cells] as Cell[];
    next[i] = mark;
    if (winnerOf(next) === mark) return i;
  }
  return -1;
}

/** Best move for AI mark (perfect play). */
export function bestAiMove(cells: Cell[], ai: Mark): number {
  const human: Mark = ai === "X" ? "O" : "X";
  const copy = [...cells] as Cell[];
  const { index } = minimax(copy, ai, human, true);
  if (index >= 0) return index;
  return cells.findIndex((c) => !c);
}

/**
 * Difficulty-tuned AI:
 * - easy: mostly random; sometimes blocks/takes a win
 * - medium: often optimal; sometimes slips
 * - hard: perfect minimax
 */
export function pickAiMove(
  cells: Cell[],
  ai: Mark,
  difficulty: AiDifficulty = "hard",
): number {
  const empties = emptyIndexes(cells);
  if (empties.length === 0) return -1;

  const human: Mark = ai === "X" ? "O" : "X";
  const perfect = bestAiMove(cells, ai);
  const winNow = winningMove(cells, ai);
  const block = winningMove(cells, human);

  if (difficulty === "hard") {
    return perfect >= 0 ? perfect : empties[0]!;
  }

  if (difficulty === "easy") {
    // Take an obvious win ~40% of the time; otherwise random.
    if (winNow >= 0 && Math.random() < 0.4) return winNow;
    // Rarely block (~25%).
    if (block >= 0 && Math.random() < 0.25) return block;
    return randomOf(empties);
  }

  // medium — usually solid, occasional mistake
  if (winNow >= 0) return winNow;
  if (block >= 0 && Math.random() < 0.85) return block;
  if (perfect >= 0 && Math.random() < 0.55) return perfect;

  const preferred = [4, 0, 2, 6, 8, 1, 3, 5, 7].filter((i) =>
    empties.includes(i),
  );
  return randomOf(preferred.length ? preferred : empties);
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
