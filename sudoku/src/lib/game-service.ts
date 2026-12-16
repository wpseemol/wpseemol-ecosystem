import type {
  Difficulty,
  GameSession,
  SudokuPuzzle,
  User,
} from "@/generated/prisma";
import { prisma } from "./db";
import { generatePuzzle } from "./sudoku/generator";
import { isComplete, isValidPlacement } from "./sudoku/solver";
import {
  emptyNotes,
  nextDifficulty,
  stringToGrid,
  type NotesGrid,
} from "./sudoku/types";
import { ensureMonthlyRotation, recomputeMonthlyWinner } from "./rotation";
import { monthKey } from "./sudoku/types";

const MAX_MISTAKES = 3;

export type PublicSession = {
  id: string;
  difficulty: Difficulty;
  currentGrid: string;
  initialGrid: string;
  notesGrid: NotesGrid;
  mistakes: number;
  maxMistakes: number;
  status: "ACTIVE" | "SOLVED" | "DESTROYED";
  elapsedSeconds: number;
  puzzleId: string;
  patternHash: string;
  firstSolver: {
    id: string;
    displayName: string;
  } | null;
  isFirstSolveClaim?: boolean;
  nextSession?: PublicSession | null;
  message?: string;
};

function parseNotes(raw: string): NotesGrid {
  try {
    const parsed = JSON.parse(raw) as NotesGrid;
    if (!Array.isArray(parsed) || parsed.length !== 81) return emptyNotes();
    return parsed.map((n) => (Array.isArray(n) ? n.filter((d) => d >= 1 && d <= 9) : []));
  } catch {
    return emptyNotes();
  }
}

export function toPublicSession(
  session: GameSession & {
    puzzle: SudokuPuzzle & {
      firstSolver?: { id: string; displayName: string } | null;
    };
  },
  extras?: Partial<PublicSession>,
): PublicSession {
  return {
    id: session.id,
    difficulty: session.difficulty,
    currentGrid: session.currentGrid,
    initialGrid: session.puzzle.initialGrid,
    notesGrid: parseNotes(session.notesGrid),
    mistakes: session.mistakes,
    maxMistakes: MAX_MISTAKES,
    status: session.status,
    elapsedSeconds: session.elapsedSeconds,
    puzzleId: session.puzzleId,
    patternHash: session.puzzle.patternHash,
    firstSolver: session.puzzle.firstSolver
      ? {
          id: session.puzzle.firstSolver.id,
          displayName: session.puzzle.firstSolver.displayName,
        }
      : null,
    ...extras,
  };
}

async function getOrCreatePuzzle(
  difficulty: Difficulty,
  challengeBoost = 0,
): Promise<SudokuPuzzle> {
  const generated = generatePuzzle(difficulty, challengeBoost);

  const existing = await prisma.sudokuPuzzle.findUnique({
    where: { patternHash: generated.patternHash },
  });
  if (existing) return existing;

  return prisma.sudokuPuzzle.create({
    data: {
      patternHash: generated.patternHash,
      difficulty,
      initialGrid: generated.initialString,
      solutionGrid: generated.solutionString,
      challengeRating: generated.challengeRating,
    },
  });
}

export async function startGame(
  user: User,
  opts: { difficulty?: Difficulty; useMonthlyPriority?: boolean } = {},
) {
  await ensureMonthlyRotation();
  const rotation = await ensureMonthlyRotation();

  let difficulty: Difficulty =
    opts.difficulty ??
    (opts.useMonthlyPriority !== false
      ? rotation.activeDifficulty
      : "MEDIUM");

  // End any previous ACTIVE session for this user (abandoned)
  await prisma.gameSession.updateMany({
    where: { userId: user.id, status: "ACTIVE" },
    data: { status: "DESTROYED", completedAt: new Date() },
  });

  const puzzle = await getOrCreatePuzzle(difficulty);
  const session = await prisma.gameSession.create({
    data: {
      userId: user.id,
      puzzleId: puzzle.id,
      difficulty,
      currentGrid: puzzle.initialGrid,
      notesGrid: JSON.stringify(emptyNotes()),
      mistakes: 0,
      status: "ACTIVE",
      elapsedSeconds: 0,
    },
    include: {
      puzzle: {
        include: {
          firstSolver: { select: { id: true, displayName: true } },
        },
      },
    },
  });

  return toPublicSession(session);
}

export async function applyMove(
  user: User,
  sessionId: string,
  input: {
    cellIndex: number;
    value: number; // 0 = clear
    notes?: number[];
    notesMode?: boolean;
    /** Place the correct solution digit without counting a mistake. */
    hint?: boolean;
    elapsedSeconds?: number;
  },
) {
  const session = await prisma.gameSession.findFirst({
    where: { id: sessionId, userId: user.id },
    include: {
      puzzle: {
        include: {
          firstSolver: { select: { id: true, displayName: true } },
        },
      },
    },
  });

  if (!session) {
    return { error: "Game not found", status: 404 as const };
  }

  if (session.status !== "ACTIVE") {
    return {
      error:
        session.status === "DESTROYED"
          ? "Game over — 3 mistakes reached"
          : "Game already finished",
      status: 409 as const,
      session: toPublicSession(session),
    };
  }

  const { cellIndex, value, notesMode, notes, hint, elapsedSeconds } = input;
  if (cellIndex < 0 || cellIndex > 80) {
    return { error: "Invalid cell", status: 400 as const };
  }

  const initial = stringToGrid(session.puzzle.initialGrid);
  if (initial[cellIndex] !== 0) {
    return { error: "Cannot edit a clue cell", status: 400 as const };
  }

  const elapsed = Math.max(session.elapsedSeconds, elapsedSeconds ?? 0);
  const current = stringToGrid(session.currentGrid);
  const notesGrid = parseNotes(session.notesGrid);
  const solution = stringToGrid(session.puzzle.solutionGrid);

  // Hint: reveal correct digit for empty cell (no mistake)
  if (hint) {
    if (current[cellIndex] !== 0) {
      return { error: "Cell already filled", status: 400 as const };
    }
    return applyMove(user, sessionId, {
      cellIndex,
      value: solution[cellIndex],
      elapsedSeconds: elapsed,
    });
  }

  // Notes mode — no mistake scoring
  if (notesMode) {
    notesGrid[cellIndex] = (notes ?? [])
      .filter((n) => n >= 1 && n <= 9)
      .sort((a, b) => a - b);
    const updated = await prisma.gameSession.update({
      where: { id: session.id },
      data: {
        notesGrid: JSON.stringify(notesGrid),
        elapsedSeconds: elapsed,
      },
      include: {
        puzzle: {
          include: {
            firstSolver: { select: { id: true, displayName: true } },
          },
        },
      },
    });
    return { session: toPublicSession(updated) };
  }

  // Clear cell
  if (value === 0) {
    current[cellIndex] = 0;
    notesGrid[cellIndex] = [];
    const updated = await prisma.gameSession.update({
      where: { id: session.id },
      data: {
        currentGrid: current.join(""),
        notesGrid: JSON.stringify(notesGrid),
        elapsedSeconds: elapsed,
      },
      include: {
        puzzle: {
          include: {
            firstSolver: { select: { id: true, displayName: true } },
          },
        },
      },
    });
    return { session: toPublicSession(updated) };
  }

  if (value < 1 || value > 9) {
    return { error: "Value must be 0–9", status: 400 as const };
  }

  // Wrong digit → mistake
  if (value !== solution[cellIndex]) {
    // Also reject illegal placements that conflict with peers (optional soft check)
    const mistakes = session.mistakes + 1;
    if (mistakes >= MAX_MISTAKES) {
      const destroyed = await prisma.gameSession.update({
        where: { id: session.id },
        data: {
          mistakes,
          status: "DESTROYED",
          completedAt: new Date(),
          elapsedSeconds: elapsed,
          // keep board without writing the wrong digit
        },
        include: {
          puzzle: {
            include: {
              firstSolver: { select: { id: true, displayName: true } },
            },
          },
        },
      });
      return {
        session: toPublicSession(destroyed, {
          message: "Game Over — 3 Mistakes Reached",
        }),
        incorrect: true,
      };
    }

    const updated = await prisma.gameSession.update({
      where: { id: session.id },
      data: { mistakes, elapsedSeconds: elapsed },
      include: {
        puzzle: {
          include: {
            firstSolver: { select: { id: true, displayName: true } },
          },
        },
      },
    });
    return {
      session: toPublicSession(updated, {
        message: `Incorrect — ${mistakes}/${MAX_MISTAKES} mistakes`,
      }),
      incorrect: true,
    };
  }

  // Correct digit
  if (!isValidPlacement(current, cellIndex, value) && current[cellIndex] !== value) {
    // Still accept if it matches solution (solution is authoritative)
  }
  current[cellIndex] = value as 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
  notesGrid[cellIndex] = [];

  if (isComplete(current, solution)) {
    let isFirstSolveClaim = false;
    if (!session.puzzle.firstSolverUserId) {
      await prisma.sudokuPuzzle.update({
        where: { id: session.puzzleId },
        data: {
          firstSolverUserId: user.id,
          firstSolvedAt: new Date(),
        },
      });
      isFirstSolveClaim = true;
    }

    const solved = await prisma.gameSession.update({
      where: { id: session.id },
      data: {
        currentGrid: current.join(""),
        notesGrid: JSON.stringify(notesGrid),
        status: "SOLVED",
        completedAt: new Date(),
        elapsedSeconds: elapsed,
      },
      include: {
        puzzle: {
          include: {
            firstSolver: { select: { id: true, displayName: true } },
          },
        },
      },
    });

    await recomputeMonthlyWinner(monthKey());

    // Escalate difficulty and auto-start next game
    const harder = nextDifficulty(session.difficulty);
    const boost =
      session.difficulty === "HARD"
        ? Math.min(8, (session.puzzle.challengeRating ?? 1) + 1)
        : 0;
    const nextPuzzle = await getOrCreatePuzzle(harder, boost);
    const next = await prisma.gameSession.create({
      data: {
        userId: user.id,
        puzzleId: nextPuzzle.id,
        difficulty: harder,
        currentGrid: nextPuzzle.initialGrid,
        notesGrid: JSON.stringify(emptyNotes()),
        mistakes: 0,
        status: "ACTIVE",
        elapsedSeconds: 0,
      },
      include: {
        puzzle: {
          include: {
            firstSolver: { select: { id: true, displayName: true } },
          },
        },
      },
    });

    return {
      session: toPublicSession(solved, {
        isFirstSolveClaim,
        message: isFirstSolveClaim
          ? "Solved — you claimed first-solver on this pattern!"
          : "Solved — loading a harder puzzle…",
        nextSession: toPublicSession(next),
      }),
    };
  }

  const updated = await prisma.gameSession.update({
    where: { id: session.id },
    data: {
      currentGrid: current.join(""),
      notesGrid: JSON.stringify(notesGrid),
      elapsedSeconds: elapsed,
    },
    include: {
      puzzle: {
        include: {
          firstSolver: { select: { id: true, displayName: true } },
        },
      },
    },
  });

  return { session: toPublicSession(updated) };
}

export async function getHomePayload(user: User | null) {
  const rotation = await ensureMonthlyRotation();
  await recomputeMonthlyWinner(rotation.monthKey);
  const fresh = await ensureMonthlyRotation();

  let winnerStats: {
    solvesThisMonth: number;
    pointsHint: string;
  } | null = null;

  if (fresh.winnerUserId) {
    const [y, m] = fresh.monthKey.split("-").map(Number);
    const start = new Date(Date.UTC(y, m - 1, 1));
    const end = new Date(Date.UTC(y, m, 1));
    const solvesThisMonth = await prisma.gameSession.count({
      where: {
        userId: fresh.winnerUserId,
        status: "SOLVED",
        completedAt: { gte: start, lt: end },
      },
    });
    winnerStats = {
      solvesThisMonth,
      pointsHint: `${solvesThisMonth} verified solve${solvesThisMonth === 1 ? "" : "s"} this month`,
    };
  }

  const active = user
    ? await prisma.gameSession.findFirst({
        where: { userId: user.id, status: "ACTIVE" },
        include: {
          puzzle: {
            include: {
              firstSolver: { select: { id: true, displayName: true } },
            },
          },
        },
        orderBy: { startedAt: "desc" },
      })
    : null;

  const recent = user
    ? await prisma.gameSession.findMany({
        where: { userId: user.id },
        orderBy: { startedAt: "desc" },
        take: 5,
        include: {
          puzzle: { select: { patternHash: true, difficulty: true } },
        },
      })
    : [];

  return {
    monthKey: fresh.monthKey,
    priorityOrder: JSON.parse(fresh.priorityOrder) as Difficulty[],
    activeDifficulty: fresh.activeDifficulty,
    monthlyWinner: fresh.winner
      ? {
          id: fresh.winner.id,
          displayName: fresh.winner.displayName,
          username: fresh.winner.username,
          avatarUrl: fresh.winner.avatarUrl,
          ...winnerStats,
        }
      : null,
    me: user
      ? {
          id: user.id,
          displayName: user.displayName,
          username: user.username,
          avatarUrl: user.avatarUrl,
        }
      : null,
    activeSession: active ? toPublicSession(active) : null,
    recentSessions: recent.map((s) => ({
      id: s.id,
      status: s.status,
      difficulty: s.difficulty,
      mistakes: s.mistakes,
      elapsedSeconds: s.elapsedSeconds,
      patternHash: s.puzzle.patternHash,
      startedAt: s.startedAt,
      completedAt: s.completedAt,
    })),
  };
}

export async function getUserProfile(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) return null;

  const [played, solved, destroyed, firstPatterns, recent, monthSolves] =
    await Promise.all([
      prisma.gameSession.count({ where: { userId } }),
      prisma.gameSession.count({ where: { userId, status: "SOLVED" } }),
      prisma.gameSession.count({ where: { userId, status: "DESTROYED" } }),
      prisma.sudokuPuzzle.findMany({
        where: { firstSolverUserId: userId },
        orderBy: { firstSolvedAt: "desc" },
        take: 50,
      }),
      prisma.gameSession.findMany({
        where: { userId },
        orderBy: { startedAt: "desc" },
        take: 20,
        include: {
          puzzle: { select: { patternHash: true, difficulty: true } },
        },
      }),
      (async () => {
        const key = monthKey();
        const [y, m] = key.split("-").map(Number);
        const start = new Date(Date.UTC(y, m - 1, 1));
        const end = new Date(Date.UTC(y, m, 1));
        return prisma.gameSession.count({
          where: {
            userId,
            status: "SOLVED",
            completedAt: { gte: start, lt: end },
          },
        });
      })(),
    ]);

  // Streak: consecutive calendar days with a SOLVED session ending today backward
  const solves = await prisma.gameSession.findMany({
    where: { userId, status: "SOLVED", completedAt: { not: null } },
    select: { completedAt: true },
    orderBy: { completedAt: "desc" },
    take: 90,
  });
  const days = new Set(
    solves.map((s) => s.completedAt!.toISOString().slice(0, 10)),
  );
  let streak = 0;
  const cursor = new Date();
  for (;;) {
    const key = cursor.toISOString().slice(0, 10);
    if (!days.has(key)) break;
    streak += 1;
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }

  return {
    user: {
      id: user.id,
      displayName: user.displayName,
      username: user.username,
      avatarUrl: user.avatarUrl,
      createdAt: user.createdAt,
    },
    stats: {
      gamesPlayed: played,
      totalSolved: solved,
      destroyed,
      currentStreak: streak,
      solvesThisMonth: monthSolves,
    },
    firstSolvedPatterns: firstPatterns.map((p) => ({
      id: p.id,
      patternHash: p.patternHash,
      difficulty: p.difficulty,
      firstSolvedAt: p.firstSolvedAt,
      challengeRating: p.challengeRating,
      badge: p.patternHash.slice(0, 8).toUpperCase(),
    })),
    recentGames: recent.map((s) => ({
      id: s.id,
      status: s.status,
      difficulty: s.difficulty,
      mistakes: s.mistakes,
      elapsedSeconds: s.elapsedSeconds,
      patternHash: s.puzzle.patternHash,
      startedAt: s.startedAt,
      completedAt: s.completedAt,
    })),
  };
}
