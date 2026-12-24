import type { Cell } from "@/lib/ttt";

export type Mark = "X" | "O";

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

export function emptyBoard(): Cell[] {
  return Array.from({ length: 9 }, () => "" as Cell);
}

export function winnerOf(board: Cell[]): {
  mark: Mark | "draw" | null;
  line: number[] | null;
} {
  for (const line of LINES) {
    const [a, b, c] = line;
    const v = board[a];
    if (v && v === board[b] && v === board[c]) {
      return { mark: v as Mark, line: [...line] };
    }
  }
  if (board.every(Boolean)) return { mark: "draw", line: null };
  return { mark: null, line: null };
}

function scoreBoard(board: Cell[], ai: Mark, depth: number): number {
  const { mark } = winnerOf(board);
  if (mark === ai) return 10 - depth;
  if (mark && mark !== "draw") return depth - 10;
  if (mark === "draw") return 0;
  return 0;
}

function minimax(
  board: Cell[],
  turn: Mark,
  ai: Mark,
  depth: number,
): { score: number; index: number } {
  const { mark } = winnerOf(board);
  if (mark) {
    return { score: scoreBoard(board, ai, depth), index: -1 };
  }

  let best = { score: turn === ai ? -Infinity : Infinity, index: -1 };

  for (let i = 0; i < 9; i++) {
    if (board[i]) continue;
    const next = board.slice() as Cell[];
    next[i] = turn;
    const result = minimax(next, turn === "X" ? "O" : "X", ai, depth + 1);
    if (turn === ai) {
      if (result.score > best.score) best = { score: result.score, index: i };
    } else if (result.score < best.score) {
      best = { score: result.score, index: i };
    }
  }

  if (best.index === -1) return { score: 0, index: -1 };
  return best;
}

/** Perfect AI move; returns -1 if none. */
export function bestMove(board: Cell[], ai: Mark = "O"): number {
  return minimax(board, ai, ai, 0).index;
}

/** Same rules as backend-api `pickAiMove(…, "easy")`: mostly random, sometimes wins / blocks. */
export function easyMove(board: Cell[], ai: Mark = "O"): number {
  const empties = board.map((c, i) => (c ? -1 : i)).filter((i) => i >= 0);
  if (empties.length === 0) return -1;
  const human: Mark = ai === "X" ? "O" : "X";
  const winning = (mark: Mark) =>
    empties.find((i) => {
      const next = board.slice() as Cell[];
      next[i] = mark;
      return winnerOf(next).mark === mark;
    }) ?? -1;
  const winNow = winning(ai);
  if (winNow >= 0 && Math.random() < 0.4) return winNow;
  const block = winning(human);
  if (block >= 0 && Math.random() < 0.25) return block;
  return empties[Math.floor(Math.random() * empties.length)]!;
}

/** Soft move for demo variety — prefers center/corners, sometimes imperfect. */
export function softMove(board: Cell[], mark: Mark): number {
  const empties = board
    .map((c, i) => (c ? -1 : i))
    .filter((i) => i >= 0);
  if (empties.length === 0) return -1;

  const perfect = bestMove(board, mark);
  // ~55% perfect so auto games don't always draw the same way
  if (perfect >= 0 && Math.random() < 0.55) return perfect;

  const preferred = [4, 0, 2, 6, 8, 1, 3, 5, 7].filter((i) =>
    empties.includes(i),
  );
  const pool = preferred.length ? preferred : empties;
  return pool[Math.floor(Math.random() * pool.length)] ?? -1;
}
