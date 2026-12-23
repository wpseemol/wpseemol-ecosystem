import { createHash } from "node:crypto";
import type { SudokuDifficulty } from "@prisma/client";

export type CellValue = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
export type Grid = CellValue[];
export type NotesGrid = number[][];

export const SUDOKU_MAX_MISTAKES = 3;

export const CLUE_BOUNDS: Record<SudokuDifficulty, { min: number; max: number }> = {
  easy: { min: 38, max: 45 },
  medium: { min: 30, max: 36 },
  hard: { min: 22, max: 28 },
};

export function utcMonthKey(date = new Date()): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

export function utcYearKey(date = new Date()): string {
  return String(date.getUTCFullYear());
}

export function previousMonthKey(date = new Date()): string {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() - 1, 1));
  return utcMonthKey(d);
}

export function previousYearKey(date = new Date()): string {
  return String(date.getUTCFullYear() - 1);
}

export function priorityOrderForMonth(key: string): SudokuDifficulty[] {
  const seed = [...key].reduce((a, c) => a + c.charCodeAt(0), 0);
  const base: SudokuDifficulty[] = ["easy", "medium", "hard"];
  const shift = seed % 3;
  return [...base.slice(shift), ...base.slice(0, shift)];
}

export function featuredDifficultyForDate(date = new Date()): SudokuDifficulty {
  const order = priorityOrderForMonth(utcMonthKey(date));
  const day = date.getUTCDate();
  const idx = day <= 10 ? 0 : day <= 20 ? 1 : 2;
  return order[idx] ?? "medium";
}

export function nextHarderDifficulty(d: SudokuDifficulty): SudokuDifficulty {
  if (d === "easy") return "medium";
  return "hard";
}

export function emptyNotes(): NotesGrid {
  return Array.from({ length: 81 }, () => []);
}

export function parseNotesGrid(raw: string): NotesGrid {
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed) || parsed.length !== 81) return emptyNotes();
    return parsed.map((cell) =>
      Array.isArray(cell)
        ? [...new Set(cell.filter((n): n is number => Number.isInteger(n) && n >= 1 && n <= 9))].sort(
            (a, b) => a - b,
          )
        : [],
    );
  } catch {
    return emptyNotes();
  }
}

export function gridToString(grid: Grid): string {
  return grid.map(String).join("");
}

export function stringToGrid(raw: string): Grid {
  const out: Grid = Array.from({ length: 81 }, () => 0 as CellValue);
  for (let i = 0; i < 81; i++) {
    const n = Number(raw[i] ?? 0);
    out[i] = (Number.isInteger(n) && n >= 0 && n <= 9 ? n : 0) as CellValue;
  }
  return out;
}

export function patternHash(initial: Grid): string {
  const mask = initial.map((v) => (v === 0 ? "0" : "1")).join("");
  const map = new Map<number, number>();
  let next = 1;
  const normalized = initial
    .map((v) => {
      if (v === 0) return "0";
      if (!map.has(v)) map.set(v, next++);
      return String(map.get(v));
    })
    .join("");
  return createHash("sha256")
    .update(`${mask}:${normalized}:${gridToString(initial)}`)
    .digest("hex")
    .slice(0, 32);
}

export function isValidPlacement(grid: Grid, index: number, value: number): boolean {
  if (value < 1 || value > 9) return false;
  const r = Math.floor(index / 9);
  const c = index % 9;
  for (let i = 0; i < 9; i++) {
    if (i !== c && grid[r * 9 + i] === value) return false;
    if (i !== r && grid[i * 9 + c] === value) return false;
  }
  const br = Math.floor(r / 3) * 3;
  const bc = Math.floor(c / 3) * 3;
  for (let rr = br; rr < br + 3; rr++) {
    for (let cc = bc; cc < bc + 3; cc++) {
      const idx = rr * 9 + cc;
      if (idx !== index && grid[idx] === value) return false;
    }
  }
  return true;
}

/** Bitmask candidates (bits 1..9) for MRV exact solver. */
function candidateMask(grid: Grid, index: number): number {
  let used = 0;
  const r = Math.floor(index / 9);
  const c = index % 9;
  for (let i = 0; i < 9; i++) {
    const rv = grid[r * 9 + i];
    const cv = grid[i * 9 + c];
    if (rv) used |= 1 << rv;
    if (cv) used |= 1 << cv;
  }
  const br = Math.floor(r / 3) * 3;
  const bc = Math.floor(c / 3) * 3;
  for (let rr = br; rr < br + 3; rr++) {
    for (let cc = bc; cc < bc + 3; cc++) {
      const bv = grid[rr * 9 + cc];
      if (bv) used |= 1 << bv;
    }
  }
  return ~used & 0x3fe;
}

function popcount(mask: number): number {
  let c = 0;
  let m = mask;
  while (m) {
    m &= m - 1;
    c++;
  }
  return c;
}

/** Fast MRV solution counter — counts up to `limit` solutions (2 = uniqueness test). */
export function countSolutions(grid: Grid, limit = 2): number {
  const g = grid.slice() as Grid;
  let count = 0;

  function dfs(): boolean {
    if (count >= limit) return true;
    let bestIdx = -1;
    let bestMask = 0;
    let bestCount = 10;

    for (let i = 0; i < 81; i++) {
      if (g[i] !== 0) continue;
      const mask = candidateMask(g, i);
      const cnt = popcount(mask);
      if (cnt === 0) return false;
      if (cnt < bestCount) {
        bestCount = cnt;
        bestIdx = i;
        bestMask = mask;
        if (cnt === 1) break;
      }
    }

    if (bestIdx === -1) {
      count += 1;
      return count >= limit;
    }

    for (let v = 1; v <= 9; v++) {
      if (!(bestMask & (1 << v))) continue;
      g[bestIdx] = v as CellValue;
      if (dfs()) {
        g[bestIdx] = 0;
        return true;
      }
      g[bestIdx] = 0;
    }
    return false;
  }

  dfs();
  return count;
}

/** Human-style singles propagation for difficulty calibration. */
function analyzeSingles(initial: Grid): { passes: number; remainingEmpty: number; minBoxClues: number } {
  const g = initial.slice() as Grid;
  let minBoxClues = 9;
  for (let br = 0; br < 9; br += 3) {
    for (let bc = 0; bc < 9; bc += 3) {
      let boxClues = 0;
      for (let r = br; r < br + 3; r++) {
        for (let c = bc; c < bc + 3; c++) {
          if (initial[r * 9 + c] !== 0) boxClues++;
        }
      }
      minBoxClues = Math.min(minBoxClues, boxClues);
    }
  }

  let passes = 0;
  for (;;) {
    let placed = false;
    for (let i = 0; i < 81; i++) {
      if (g[i] !== 0) continue;
      const mask = candidateMask(g, i);
      if (popcount(mask) === 1) {
        for (let v = 1; v <= 9; v++) {
          if (mask & (1 << v)) {
            g[i] = v as CellValue;
            placed = true;
            break;
          }
        }
      }
    }
    if (!placed) break;
    passes++;
  }

  return {
    passes,
    remainingEmpty: g.filter((v) => v === 0).length,
    minBoxClues,
  };
}

export type PuzzleVerification =
  | {
      ok: true;
      clueCount: number;
      challengeRating: number;
      patternHash: string;
    }
  | {
      ok: false;
      reason: string;
    };

/**
 * Authoritative server algorithm check before any puzzle enters
 * `SudokuEasyPuzzle`, `SudokuMediumPuzzle`, or `SudokuHardPuzzle`.
 */
export function verifySudokuPuzzle(
  initialString: string,
  solutionString: string,
  difficulty: SudokuDifficulty,
): PuzzleVerification {
  if (!/^[0-9]{81}$/.test(initialString)) {
    return { ok: false, reason: "initialGrid must be 81 digits (0–9)." };
  }
  if (!/^[1-9]{81}$/.test(solutionString)) {
    return { ok: false, reason: "solutionGrid must be 81 digits (1–9)." };
  }

  const initial = stringToGrid(initialString);
  const solution = stringToGrid(solutionString);

  // 1. Validate solution satisfies all 27 Sudoku units
  for (let i = 0; i < 81; i++) {
    if (!isValidPlacement(solution, i, solution[i])) {
      return { ok: false, reason: `Invalid solution digit at cell ${i}.` };
    }
  }

  // 2. Validate every initial clue matches the solution and has no conflicts
  let clueCount = 0;
  for (let i = 0; i < 81; i++) {
    if (initial[i] === 0) continue;
    clueCount++;
    if (initial[i] !== solution[i]) {
      return { ok: false, reason: `Clue mismatch at cell ${i}.` };
    }
    if (!isValidPlacement(initial, i, initial[i])) {
      return { ok: false, reason: `Conflicting clue at cell ${i}.` };
    }
  }

  // 3. Validate clue bounds for the target table
  const bounds = CLUE_BOUNDS[difficulty];
  if (clueCount < bounds.min || clueCount > bounds.max) {
    return {
      ok: false,
      reason: `Clue count ${clueCount} outside ${difficulty} bounds (${bounds.min}–${bounds.max}).`,
    };
  }

  // 4. Validate box distribution
  const logic = analyzeSingles(initial);
  if (difficulty === "easy" && logic.minBoxClues < 2) {
    return { ok: false, reason: "Easy puzzle must have at least 2 clues per 3x3 box." };
  }

  // 5. Exact solver check: strictly 1 unique solution
  if (countSolutions(initial, 2) !== 1) {
    return { ok: false, reason: "Puzzle does not have a unique solution." };
  }

  const challengeRating =
    (difficulty === "hard" ? 6 : difficulty === "medium" ? 3 : 1) +
    Math.min(4, Math.floor(logic.remainingEmpty / 12)) +
    Math.max(0, Math.round((bounds.max - clueCount) / 3));

  return {
    ok: true,
    clueCount,
    challengeRating,
    patternHash: patternHash(initial),
  };
}

function shuffled<T>(arr: T[]): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function generateFilledBoard(): Grid {
  const grid: Grid = Array.from({ length: 81 }, () => 0 as CellValue);

  function fill(): boolean {
    let bestIdx = -1;
    let bestMask = 0;
    let bestCount = 10;
    for (let i = 0; i < 81; i++) {
      if (grid[i] !== 0) continue;
      const mask = candidateMask(grid, i);
      const cnt = popcount(mask);
      if (cnt === 0) return false;
      if (cnt < bestCount) {
        bestCount = cnt;
        bestIdx = i;
        bestMask = mask;
        if (cnt === 1) break;
      }
    }
    if (bestIdx === -1) return true;

    for (const v of shuffled([1, 2, 3, 4, 5, 6, 7, 8, 9])) {
      if (!(bestMask & (1 << v))) continue;
      grid[bestIdx] = v as CellValue;
      if (fill()) return true;
      grid[bestIdx] = 0;
    }
    return false;
  }

  fill();
  return grid;
}

export type GeneratedVerifiedPuzzle = {
  difficulty: SudokuDifficulty;
  patternHash: string;
  initialGrid: string;
  solutionGrid: string;
  clueCount: number;
  challengeRating: number;
};

/** Generate and algorithm-verify a fresh puzzle for `easy`, `medium`, or `hard`. */
export function generateVerifiedPuzzle(
  difficulty: SudokuDifficulty,
  challengeBoost = 0,
): GeneratedVerifiedPuzzle {
  const bounds = CLUE_BOUNDS[difficulty];
  const goalClues = Math.max(
    bounds.min,
    bounds.max - 3 - Math.min(3, Math.max(0, challengeBoost)),
  );
  const indices = Array.from({ length: 81 }, (_, i) => i);

  for (let attempt = 0; attempt < 60; attempt++) {
    const solution = generateFilledBoard();
    const puzzle = solution.slice() as Grid;
    let clues = 81;

    for (const idx of shuffled(indices)) {
      if (clues <= goalClues) break;
      const r = Math.floor(idx / 9);
      const c = idx % 9;
      if (difficulty === "easy") {
        // Keep >= 2 clues in every 3x3 box for friendly openings
        const br = Math.floor(r / 3) * 3;
        const bc = Math.floor(c / 3) * 3;
        let boxClues = 0;
        for (let rr = br; rr < br + 3; rr++) {
          for (let cc = bc; cc < bc + 3; cc++) {
            if (puzzle[rr * 9 + cc] !== 0) boxClues++;
          }
        }
        if (boxClues <= 2) continue;
      }

      const backup = puzzle[idx];
      puzzle[idx] = 0;
      if (countSolutions(puzzle, 2) !== 1) {
        puzzle[idx] = backup;
      } else {
        clues--;
      }
    }

    if (clues < bounds.min || clues > bounds.max) continue;

    const initialStr = gridToString(puzzle);
    const solutionStr = gridToString(solution);
    const check = verifySudokuPuzzle(initialStr, solutionStr, difficulty);
    if (check.ok) {
      return {
        difficulty,
        patternHash: check.patternHash,
        initialGrid: initialStr,
        solutionGrid: solutionStr,
        clueCount: check.clueCount,
        challengeRating: check.challengeRating,
      };
    }
  }

  // Deterministic fallback within exact bounds
  for (;;) {
    const solution = generateFilledBoard();
    const puzzle = solution.slice() as Grid;
    let clues = 81;
    for (const idx of shuffled(indices)) {
      if (clues <= bounds.max - 1) break;
      const backup = puzzle[idx];
      puzzle[idx] = 0;
      if (countSolutions(puzzle, 2) !== 1) {
        puzzle[idx] = backup;
      } else {
        clues--;
      }
    }
    const initialStr = gridToString(puzzle);
    const solutionStr = gridToString(solution);
    const check = verifySudokuPuzzle(initialStr, solutionStr, difficulty);
    if (check.ok) {
      return {
        difficulty,
        patternHash: check.patternHash,
        initialGrid: initialStr,
        solutionGrid: solutionStr,
        clueCount: check.clueCount,
        challengeRating: check.challengeRating,
      };
    }
  }
}

export type FairSolveEvaluation = {
  verifiedFair: boolean;
  ranked: boolean;
  disqualifyReason: string | null;
  pointsAwarded: number;
  breakdown: {
    basePoints: number;
    speedBonus: number;
    cleanBonus: number;
    mistakePenalty: number;
    firstSolverBonus: number;
  };
};

/**
 * Prize-grade Championship scoring & anti-cheat algorithm.
 * Used for Monthly Winner (1-month Free Winner Ad now; Prize Bond / Cash ready in future)
 * and Yearly Winner declarations.
 */
export function evaluateChampionshipSolve(input: {
  difficulty: SudokuDifficulty;
  clueCount: number;
  durationSec: number;
  moveCount: number;
  mistakes: number;
  hintsUsed: number;
  isFirstSolverClaim: boolean;
  alreadySolvedPattern: boolean;
}): FairSolveEvaluation {
  const emptyCells = Math.max(1, 81 - input.clueCount);
  const minHumanSec = Math.max(15, Math.floor(emptyCells * 0.8));

  // Anti-cheat check: impossible solve speed or missing moves
  if (input.durationSec < minHumanSec || input.moveCount < emptyCells) {
    return {
      verifiedFair: false,
      ranked: false,
      disqualifyReason: "anti_cheat_speed",
      pointsAwarded: 0,
      breakdown: {
        basePoints: 0,
        speedBonus: 0,
        cleanBonus: 0,
        mistakePenalty: 0,
        firstSolverBonus: 0,
      },
    };
  }

  // Hints make the run unranked (practice solve — 0 championship points)
  if (input.hintsUsed > 0) {
    return {
      verifiedFair: true,
      ranked: false,
      disqualifyReason: "hint_used_unranked",
      pointsAwarded: 0,
      breakdown: {
        basePoints: 0,
        speedBonus: 0,
        cleanBonus: 0,
        mistakePenalty: 0,
        firstSolverBonus: 0,
      },
    };
  }

  // Re-solving an already-solved pattern awards 0 championship points
  if (input.alreadySolvedPattern) {
    return {
      verifiedFair: true,
      ranked: false,
      disqualifyReason: "repeat_pattern",
      pointsAwarded: 0,
      breakdown: {
        basePoints: 0,
        speedBonus: 0,
        cleanBonus: 0,
        mistakePenalty: 0,
        firstSolverBonus: 0,
      },
    };
  }

  const basePoints =
    input.difficulty === "hard" ? 400 : input.difficulty === "medium" ? 220 : 100;
  const parSec =
    input.difficulty === "hard" ? 960 : input.difficulty === "medium" ? 600 : 360;
  const maxSpeed =
    input.difficulty === "hard" ? 140 : input.difficulty === "medium" ? 80 : 40;

  const speedRatio = Math.max(0, Math.min(1, (parSec - input.durationSec) / parSec));
  const speedBonus = Math.round(maxSpeed * speedRatio);
  const cleanBonus = input.mistakes === 0 ? 25 : 0;
  const mistakePenalty = input.mistakes * 25;
  const firstSolverBonus = input.isFirstSolverClaim ? 50 : 0;

  const pointsAwarded = Math.max(
    25,
    basePoints + speedBonus + cleanBonus - mistakePenalty + firstSolverBonus,
  );

  return {
    verifiedFair: true,
    ranked: true,
    disqualifyReason: null,
    pointsAwarded,
    breakdown: {
      basePoints,
      speedBonus,
      cleanBonus,
      mistakePenalty,
      firstSolverBonus,
    },
  };
}
