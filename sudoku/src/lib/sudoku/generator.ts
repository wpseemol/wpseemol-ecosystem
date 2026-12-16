import { patternHash } from "./patternHash";
import { generateFilledBoard, hasUniqueSolution } from "./solver";
import {
  CLUE_TARGETS,
  type Difficulty,
  type Grid,
  gridToString,
} from "./types";

export type GeneratedPuzzle = {
  difficulty: Difficulty;
  initialGrid: Grid;
  solutionGrid: Grid;
  patternHash: string;
  challengeRating: number;
  initialString: string;
  solutionString: string;
};

/**
 * Dig a unique-solution puzzle from a filled board by removing clues
 * until we hit the difficulty target (or max attempts).
 */
export function generatePuzzle(
  difficulty: Difficulty,
  challengeBoost = 0,
): GeneratedPuzzle {
  const target = CLUE_TARGETS[difficulty];
  const goalClues = Math.max(
    17,
    target.min - Math.min(challengeBoost, 6),
  );
  const maxClues = target.max;

  for (let attempt = 0; attempt < 40; attempt++) {
    const solution = generateFilledBoard();
    const puzzle = solution.slice() as Grid;
    const order = shuffledIndices();

    for (const idx of order) {
      const clues = puzzle.filter((v) => v !== 0).length;
      if (clues <= goalClues) break;
      if (clues <= 17) break;

      const backup = puzzle[idx];
      puzzle[idx] = 0;
      if (!hasUniqueSolution(puzzle)) {
        puzzle[idx] = backup;
      }
    }

    const clues = puzzle.filter((v) => v !== 0).length;
    if (clues > maxClues && attempt < 35) {
      // too easy — keep digging on a fresh board
      continue;
    }
    if (!hasUniqueSolution(puzzle)) continue;

    const hash = patternHash(puzzle);
    const challengeRating =
      1 +
      challengeBoost +
      (difficulty === "HARD" ? 2 : difficulty === "MEDIUM" ? 1 : 0) +
      Math.max(0, Math.round((36 - clues) / 4));

    return {
      difficulty,
      initialGrid: puzzle,
      solutionGrid: solution,
      patternHash: hash,
      challengeRating,
      initialString: gridToString(puzzle),
      solutionString: gridToString(solution),
    };
  }

  // Fallback: milder dig
  const solution = generateFilledBoard();
  const puzzle = solution.slice() as Grid;
  const order = shuffledIndices();
  const floor = Math.max(17, target.min);
  for (const idx of order) {
    if (puzzle.filter((v) => v !== 0).length <= floor) break;
    const backup = puzzle[idx];
    puzzle[idx] = 0;
    if (!hasUniqueSolution(puzzle)) puzzle[idx] = backup;
  }

  return {
    difficulty,
    initialGrid: puzzle,
    solutionGrid: solution,
    patternHash: patternHash(puzzle),
    challengeRating: 1 + challengeBoost,
    initialString: gridToString(puzzle),
    solutionString: gridToString(solution),
  };
}

function shuffledIndices(): number[] {
  const a = Array.from({ length: 81 }, (_, i) => i);
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
