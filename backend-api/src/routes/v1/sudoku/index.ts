import { Router } from "express";
import type { SudokuDifficulty, SudokuGame } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/db";
import { AD_DESIGNS } from "@/lib/ads";
import { personCard, personCardSelect, publicProfile } from "@/lib/public-card";
import {
  emptyNotes,
  evaluateChampionshipSolve,
  featuredDifficultyForDate,
  generateVerifiedPuzzle,
  nextHarderDifficulty,
  parseNotesGrid,
  previousMonthKey,
  previousYearKey,
  priorityOrderForMonth,
  stringToGrid,
  SUDOKU_MAX_MISTAKES,
  utcMonthKey,
  utcYearKey,
} from "@/lib/sudoku-engine";
import { httpUrl, idSchema, optionalSafeText, rejectBadId, safeText } from "@/lib/validation";
import { requireAppLevel } from "@/middleware/app-level";
import { optionalAuth, requireAuth, type AuthedRequest } from "@/middleware/auth";
import { rateLimit } from "@/middleware/rate-limit";

const sudokuRouter: Router = Router();

sudokuRouter.use(requireAppLevel("sudoku"));
sudokuRouter.param("id", rejectBadId);
sudokuRouter.param("userId", rejectBadId);

const startLimit = rateLimit({ name: "sudoku-start", windowMs: 60_000, max: 30 });
const moveLimit = rateLimit({ name: "sudoku-move", windowMs: 60_000, max: 240 });
const winnerAdLimit = rateLimit({ name: "sudoku-winner-ad", windowMs: 10 * 60_000, max: 15 });
const profileLimit = rateLimit({ name: "sudoku-profile", windowMs: 60_000, max: 60 });

const difficultySchema = z.enum(["easy", "medium", "hard"]);

const startBodySchema = z
  .object({
    difficulty: difficultySchema.optional(),
    useFeatured: z.boolean().optional(),
  })
  .strict();

const moveBodySchema = z
  .object({
    cellIndex: z.number().int().min(0).max(80),
    value: z.number().int().min(0).max(9).optional(),
    notesMode: z.boolean().optional(),
    notes: z.array(z.number().int().min(1).max(9)).max(9).optional(),
    hint: z.boolean().optional(),
  })
  .strict();

const winnerAdSchema = z
  .object({
    awardId: idSchema.optional(),
    headline: safeText("Headline", 100, { min: 4 }),
    body: safeText("Description", 220, { min: 8 }),
    cta: optionalSafeText("Button text", 32),
    url: httpUrl(500),
    mediaUrl: z.union([httpUrl(500), z.literal(""), z.null()]).optional(),
    design: z.enum(AD_DESIGNS).default("signal"),
  })
  .strict();

function rewardConfig() {
  const rawMode = (process.env.SUDOKU_REWARD_MODE ?? "winner_ad").trim().toLowerCase();
  const mode =
    rawMode === "prize_bond" || rawMode === "cash_prize" ? rawMode : "winner_ad";
  const adDurationDays = 30;
  const summary =
    mode === "prize_bond"
      ? "Official Prize Bond reward + Championship badge"
      : mode === "cash_prize"
        ? "Official Cash Prize reward + Championship badge"
        : "1-month Free Winner Ad across wpseemol ecosystem sites";
  return {
    currentMode: mode,
    adDurationDays,
    summary,
    futurePrizeNote:
      "Monthly & Yearly Champions earn a 30-day free sponsored ad across our ecosystem sites now — built on a tamper-proof server scoring algorithm ready for upcoming Prize Bond & Cash Prize seasons.",
  };
}

let bankSeeded = false;

/** Seed at least 3 algorithm-verified puzzles in each of Easy / Medium / Hard tables. */
async function ensureStarterPuzzleBank() {
  if (bankSeeded) return;
  const [eCount, mCount, hCount] = await Promise.all([
    prisma.sudokuEasyPuzzle.count(),
    prisma.sudokuMediumPuzzle.count(),
    prisma.sudokuHardPuzzle.count(),
  ]);
  const tasks: Promise<unknown>[] = [];
  for (let i = eCount; i < 3; i++) {
    const p = generateVerifiedPuzzle("easy");
    tasks.push(
      prisma.sudokuEasyPuzzle.upsert({
        where: { patternHash: p.patternHash },
        create: {
          patternHash: p.patternHash,
          initialGrid: p.initialGrid,
          solutionGrid: p.solutionGrid,
          clueCount: p.clueCount,
          challengeRating: p.challengeRating,
          algorithmVerified: true,
        },
        update: {},
      }),
    );
  }
  for (let i = mCount; i < 3; i++) {
    const p = generateVerifiedPuzzle("medium");
    tasks.push(
      prisma.sudokuMediumPuzzle.upsert({
        where: { patternHash: p.patternHash },
        create: {
          patternHash: p.patternHash,
          initialGrid: p.initialGrid,
          solutionGrid: p.solutionGrid,
          clueCount: p.clueCount,
          challengeRating: p.challengeRating,
          algorithmVerified: true,
        },
        update: {},
      }),
    );
  }
  for (let i = hCount; i < 3; i++) {
    const p = generateVerifiedPuzzle("hard");
    tasks.push(
      prisma.sudokuHardPuzzle.upsert({
        where: { patternHash: p.patternHash },
        create: {
          patternHash: p.patternHash,
          initialGrid: p.initialGrid,
          solutionGrid: p.solutionGrid,
          clueCount: p.clueCount,
          challengeRating: p.challengeRating,
          algorithmVerified: true,
        },
        update: {},
      }),
    );
  }
  if (tasks.length) await Promise.all(tasks);
  bankSeeded = true;
}

type PuzzleRecord = {
  id: string;
  difficulty: SudokuDifficulty;
  patternHash: string;
  initialGrid: string;
  solutionGrid: string;
  clueCount: number;
  challengeRating: number;
  firstSolverId: string | null;
};

/** Pick an unseen verified puzzle for `userId` from the Easy, Medium, or Hard table, or generate & verify a new one. */
async function pickOrCreateVerifiedPuzzle(
  userId: string,
  difficulty: SudokuDifficulty,
  challengeBoost = 0,
): Promise<PuzzleRecord> {
  await ensureStarterPuzzleBank();

  const seenRows = await prisma.sudokuGame.findMany({
    where: { userId, difficulty },
    select: { patternHash: true },
    take: 250,
  });
  const seen = new Set(seenRows.map((r) => r.patternHash));

  if (difficulty === "easy") {
    const pool = await prisma.sudokuEasyPuzzle.findMany({
      where: { algorithmVerified: true },
      orderBy: { createdAt: "desc" },
      take: 40,
    });
    const unseen = pool.filter((p) => !seen.has(p.patternHash));
    if (unseen.length > 0 && pool.length >= 6) {
      const pick = unseen[Math.floor(Math.random() * unseen.length)]!;
      return { ...pick, difficulty: "easy" };
    }
    const gen = generateVerifiedPuzzle("easy", challengeBoost);
    const created = await prisma.sudokuEasyPuzzle.upsert({
      where: { patternHash: gen.patternHash },
      create: {
        patternHash: gen.patternHash,
        initialGrid: gen.initialGrid,
        solutionGrid: gen.solutionGrid,
        clueCount: gen.clueCount,
        challengeRating: gen.challengeRating,
        algorithmVerified: true,
      },
      update: {},
    });
    return { ...created, difficulty: "easy" };
  }

  if (difficulty === "medium") {
    const pool = await prisma.sudokuMediumPuzzle.findMany({
      where: { algorithmVerified: true },
      orderBy: { createdAt: "desc" },
      take: 40,
    });
    const unseen = pool.filter((p) => !seen.has(p.patternHash));
    if (unseen.length > 0 && pool.length >= 6) {
      const pick = unseen[Math.floor(Math.random() * unseen.length)]!;
      return { ...pick, difficulty: "medium" };
    }
    const gen = generateVerifiedPuzzle("medium", challengeBoost);
    const created = await prisma.sudokuMediumPuzzle.upsert({
      where: { patternHash: gen.patternHash },
      create: {
        patternHash: gen.patternHash,
        initialGrid: gen.initialGrid,
        solutionGrid: gen.solutionGrid,
        clueCount: gen.clueCount,
        challengeRating: gen.challengeRating,
        algorithmVerified: true,
      },
      update: {},
    });
    return { ...created, difficulty: "medium" };
  }

  const pool = await prisma.sudokuHardPuzzle.findMany({
    where: { algorithmVerified: true },
    orderBy: { createdAt: "desc" },
    take: 40,
  });
  const unseen = pool.filter((p) => !seen.has(p.patternHash));
  if (unseen.length > 0 && pool.length >= 6) {
    const pick = unseen[Math.floor(Math.random() * unseen.length)]!;
    return { ...pick, difficulty: "hard" };
  }
  const gen = generateVerifiedPuzzle("hard", challengeBoost);
  const created = await prisma.sudokuHardPuzzle.upsert({
    where: { patternHash: gen.patternHash },
    create: {
      patternHash: gen.patternHash,
      initialGrid: gen.initialGrid,
      solutionGrid: gen.solutionGrid,
      clueCount: gen.clueCount,
      challengeRating: gen.challengeRating,
      algorithmVerified: true,
    },
    update: {},
  });
  return { ...created, difficulty: "hard" };
}

async function firstSolverCardForGame(game: {
  difficulty: SudokuDifficulty;
  easyPuzzleId: string | null;
  mediumPuzzleId: string | null;
  hardPuzzleId: string | null;
}) {
  if (game.difficulty === "easy" && game.easyPuzzleId) {
    const p = await prisma.sudokuEasyPuzzle.findUnique({
      where: { id: game.easyPuzzleId },
      select: { firstSolver: { select: personCardSelect } },
    });
    return p?.firstSolver ? personCard(p.firstSolver) : null;
  }
  if (game.difficulty === "medium" && game.mediumPuzzleId) {
    const p = await prisma.sudokuMediumPuzzle.findUnique({
      where: { id: game.mediumPuzzleId },
      select: { firstSolver: { select: personCardSelect } },
    });
    return p?.firstSolver ? personCard(p.firstSolver) : null;
  }
  if (game.difficulty === "hard" && game.hardPuzzleId) {
    const p = await prisma.sudokuHardPuzzle.findUnique({
      where: { id: game.hardPuzzleId },
      select: { firstSolver: { select: personCardSelect } },
    });
    return p?.firstSolver ? personCard(p.firstSolver) : null;
  }
  return null;
}

/** Serialize a `SudokuGame` for the client — NEVER includes `solutionGrid`. */
async function serializeGame(
  game: SudokuGame,
  extras?: Record<string, unknown>,
) {
  const firstSolver = await firstSolverCardForGame(game);
  const liveElapsedSec =
    game.status === "active"
      ? Math.max(0, Math.round((Date.now() - game.startedAt.getTime()) / 1000))
      : game.durationSec;

  return {
    id: game.id,
    difficulty: game.difficulty,
    patternHash: game.patternHash,
    initialGrid: game.initialGrid,
    currentGrid: game.currentGrid,
    notesGrid: parseNotesGrid(game.notesGrid),
    moveCount: game.moveCount,
    mistakes: game.mistakes,
    maxMistakes: SUDOKU_MAX_MISTAKES,
    hintsUsed: game.hintsUsed,
    ranked: game.ranked,
    verifiedFair: game.verifiedFair,
    disqualifyReason: game.disqualifyReason,
    pointsAwarded: game.pointsAwarded,
    durationSec: liveElapsedSec,
    status: game.status,
    monthKey: game.monthKey,
    yearKey: game.yearKey,
    startedAt: game.startedAt,
    finishedAt: game.finishedAt,
    firstSolver,
    ...extras,
  };
}

type LeaderRow = {
  userId: string;
  solvesCount: number;
  hardSolvesCount: number;
  disqualifiedCount: number;
  totalPoints: number;
  totalDurationSec: number;
  lastSolvedAt: Date | null;
};

async function queryPeriodLeaderboard(
  periodType: "month" | "year",
  periodKey: string,
  limit = 10,
) {
  const rows =
    periodType === "month"
      ? await prisma.$queryRaw<LeaderRow[]>`
          SELECT
            g."userId" AS "userId",
            COUNT(*) FILTER (WHERE g."status" = 'solved' AND g."ranked" = true AND g."verifiedFair" = true AND g."pointsAwarded" > 0)::int AS "solvesCount",
            COUNT(*) FILTER (WHERE g."status" = 'solved' AND g."ranked" = true AND g."verifiedFair" = true AND g."pointsAwarded" > 0 AND g."difficulty" = 'hard')::int AS "hardSolvesCount",
            COUNT(*) FILTER (WHERE g."status" = 'disqualified')::int AS "disqualifiedCount",
            COALESCE(SUM(g."pointsAwarded") FILTER (WHERE g."status" = 'solved' AND g."ranked" = true AND g."verifiedFair" = true), 0)::int AS "totalPoints",
            COALESCE(SUM(g."durationSec") FILTER (WHERE g."status" = 'solved' AND g."ranked" = true AND g."verifiedFair" = true AND g."pointsAwarded" > 0), 0)::int AS "totalDurationSec",
            MAX(g."finishedAt") FILTER (WHERE g."status" = 'solved' AND g."ranked" = true AND g."verifiedFair" = true AND g."pointsAwarded" > 0) AS "lastSolvedAt"
          FROM "SudokuGame" g
          JOIN "User" u ON u."id" = g."userId" AND u."disabledAt" IS NULL
          WHERE g."monthKey" = ${periodKey}
          GROUP BY g."userId"
          HAVING COALESCE(SUM(g."pointsAwarded") FILTER (WHERE g."status" = 'solved' AND g."ranked" = true AND g."verifiedFair" = true), 0) > 0
          ORDER BY
            "totalPoints" DESC,
            "hardSolvesCount" DESC,
            "disqualifiedCount" ASC,
            "totalDurationSec" ASC,
            "lastSolvedAt" ASC
          LIMIT ${limit}
        `
      : await prisma.$queryRaw<LeaderRow[]>`
          SELECT
            g."userId" AS "userId",
            COUNT(*) FILTER (WHERE g."status" = 'solved' AND g."ranked" = true AND g."verifiedFair" = true AND g."pointsAwarded" > 0)::int AS "solvesCount",
            COUNT(*) FILTER (WHERE g."status" = 'solved' AND g."ranked" = true AND g."verifiedFair" = true AND g."pointsAwarded" > 0 AND g."difficulty" = 'hard')::int AS "hardSolvesCount",
            COUNT(*) FILTER (WHERE g."status" = 'disqualified')::int AS "disqualifiedCount",
            COALESCE(SUM(g."pointsAwarded") FILTER (WHERE g."status" = 'solved' AND g."ranked" = true AND g."verifiedFair" = true), 0)::int AS "totalPoints",
            COALESCE(SUM(g."durationSec") FILTER (WHERE g."status" = 'solved' AND g."ranked" = true AND g."verifiedFair" = true AND g."pointsAwarded" > 0), 0)::int AS "totalDurationSec",
            MAX(g."finishedAt") FILTER (WHERE g."status" = 'solved' AND g."ranked" = true AND g."verifiedFair" = true AND g."pointsAwarded" > 0) AS "lastSolvedAt"
          FROM "SudokuGame" g
          JOIN "User" u ON u."id" = g."userId" AND u."disabledAt" IS NULL
          WHERE g."yearKey" = ${periodKey}
          GROUP BY g."userId"
          HAVING COALESCE(SUM(g."pointsAwarded") FILTER (WHERE g."status" = 'solved' AND g."ranked" = true AND g."verifiedFair" = true), 0) > 0
          ORDER BY
            "totalPoints" DESC,
            "hardSolvesCount" DESC,
            "disqualifiedCount" ASC,
            "totalDurationSec" ASC,
            "lastSolvedAt" ASC
          LIMIT ${limit}
        `;

  if (!rows.length) return [];

  const users = await prisma.user.findMany({
    where: { id: { in: rows.map((r) => r.userId) } },
    select: personCardSelect,
  });
  const byId = new Map(users.map((u) => [u.id, personCard(u)]));

  return rows
    .filter((r) => byId.has(r.userId))
    .map((r, idx) => ({
      rank: idx + 1,
      player: byId.get(r.userId)!,
      solvesCount: r.solvesCount,
      hardSolvesCount: r.hardSolvesCount,
      disqualifiedCount: r.disqualifiedCount,
      totalPoints: r.totalPoints,
      totalDurationSec: r.totalDurationSec,
    }));
}

async function createSudokuNotification(userId: string, type: string, actorId?: string | null) {
  try {
    await prisma.notification.create({
      data: {
        userId,
        actorId: actorId ?? null,
        type,
        app: "sudoku",
      },
    });
  } catch (err) {
    console.error("[sudoku/notify]", err);
  }
}

/** Automatically declare official Winner of the Month & Winner of the Year once a period ends. */
async function settleCompletedPeriods(now = new Date()) {
  const prevMonth = previousMonthKey(now);
  const prevYear = previousYearKey(now);
  const cfg = rewardConfig();

  const existingMonth = await prisma.sudokuChampionAward.findUnique({
    where: { periodType_periodKey: { periodType: "month", periodKey: prevMonth } },
  });
  if (!existingMonth) {
    const top = await queryPeriodLeaderboard("month", prevMonth, 1);
    if (top[0]) {
      const w = top[0];
      const expires = new Date(now.getTime() + cfg.adDurationDays * 24 * 3600 * 1000);
      await prisma.sudokuChampionAward
        .create({
          data: {
            periodType: "month",
            periodKey: prevMonth,
            winnerUserId: w.player.id,
            solvesCount: w.solvesCount,
            hardSolvesCount: w.hardSolvesCount,
            disqualifiedCount: w.disqualifiedCount,
            totalPoints: w.totalPoints,
            totalDurationSec: w.totalDurationSec,
            rewardType: cfg.currentMode,
            rewardSummary: cfg.summary,
            adExpiresAt: expires,
          },
        })
        .then(() => createSudokuNotification(w.player.id, "sudoku_month_winner"))
        .catch(() => {});
    }
  }

  const existingYear = await prisma.sudokuChampionAward.findUnique({
    where: { periodType_periodKey: { periodType: "year", periodKey: prevYear } },
  });
  if (!existingYear) {
    const top = await queryPeriodLeaderboard("year", prevYear, 1);
    if (top[0]) {
      const w = top[0];
      const expires = new Date(now.getTime() + 60 * 24 * 3600 * 1000);
      await prisma.sudokuChampionAward
        .create({
          data: {
            periodType: "year",
            periodKey: prevYear,
            winnerUserId: w.player.id,
            solvesCount: w.solvesCount,
            hardSolvesCount: w.hardSolvesCount,
            disqualifiedCount: w.disqualifiedCount,
            totalPoints: w.totalPoints,
            totalDurationSec: w.totalDurationSec,
            rewardType: cfg.currentMode,
            rewardSummary: "Sudoku Player of the Year + Featured Champion Spotlight",
            adExpiresAt: expires,
          },
        })
        .then(() => createSudokuNotification(w.player.id, "sudoku_year_winner"))
        .catch(() => {});
    }
  }
}

/**
 * GET /v1/sudoku/arena
 * Playground + Championship state (Monthly race, Yearly race, Declared Champions, verified bank sizes, and signed-in player's active run).
 */
sudokuRouter.get("/arena", optionalAuth, async (req: AuthedRequest, res) => {
  try {
    await ensureStarterPuzzleBank();
    await settleCompletedPeriods();

    const now = new Date();
    const mKey = utcMonthKey(now);
    const yKey = utcYearKey(now);
    const priorityOrder = priorityOrderForMonth(mKey);
    const activeDifficulty = featuredDifficultyForDate(now);

    const [
      easyCount,
      mediumCount,
      hardCount,
      monthlyLeaderboard,
      yearlyLeaderboard,
      declaredAwards,
    ] = await Promise.all([
      prisma.sudokuEasyPuzzle.count({ where: { algorithmVerified: true } }),
      prisma.sudokuMediumPuzzle.count({ where: { algorithmVerified: true } }),
      prisma.sudokuHardPuzzle.count({ where: { algorithmVerified: true } }),
      queryPeriodLeaderboard("month", mKey, 10),
      queryPeriodLeaderboard("year", yKey, 10),
      prisma.sudokuChampionAward.findMany({
        orderBy: { declaredAt: "desc" },
        take: 12,
        include: {
          winner: { select: personCardSelect },
          winnerAd: {
            select: {
              id: true,
              headline: true,
              body: true,
              cta: true,
              url: true,
              mediaUrl: true,
              design: true,
              active: true,
              expiresAt: true,
            },
          },
        },
      }),
    ]);

    const meId = req.auth?.user.id ?? null;
    let myStanding = null;
    let activeGame = null;
    let recentGames: unknown[] = [];
    let eligibleWinnerAward = null;

    if (meId) {
      const [userRow, activeRow, recentRows, myAward, myMonthAgg, myYearAgg] =
        await Promise.all([
          prisma.user.findUnique({
            where: { id: meId },
            select: { sudokuRulesSeenAt: true },
          }),
          prisma.sudokuGame.findFirst({
            where: { userId: meId, status: "active" },
            orderBy: { startedAt: "desc" },
          }),
          prisma.sudokuGame.findMany({
            where: { userId: meId },
            orderBy: { startedAt: "desc" },
            take: 8,
          }),
          prisma.sudokuChampionAward.findFirst({
            where: {
              winnerUserId: meId,
              OR: [{ adExpiresAt: null }, { adExpiresAt: { gt: now } }],
            },
            orderBy: { declaredAt: "desc" },
            include: {
              winnerAd: {
                select: {
                  id: true,
                  headline: true,
                  body: true,
                  cta: true,
                  url: true,
                  mediaUrl: true,
                  design: true,
                  active: true,
                  expiresAt: true,
                },
              },
            },
          }),
          prisma.sudokuGame.aggregate({
            where: { userId: meId, monthKey: mKey, status: "solved", ranked: true, verifiedFair: true },
            _sum: { pointsAwarded: true },
            _count: { _all: true },
          }),
          prisma.sudokuGame.aggregate({
            where: { userId: meId, yearKey: yKey, status: "solved", ranked: true, verifiedFair: true },
            _sum: { pointsAwarded: true },
            _count: { _all: true },
          }),
        ]);

      const monthDisqualified = await prisma.sudokuGame.count({
        where: { userId: meId, monthKey: mKey, status: "disqualified" },
      });

      const mRankIdx = monthlyLeaderboard.findIndex((r) => r.player.id === meId);
      const yRankIdx = yearlyLeaderboard.findIndex((r) => r.player.id === meId);

      myStanding = {
        rulesSeenAt: userRow?.sudokuRulesSeenAt ?? null,
        monthPoints: myMonthAgg._sum.pointsAwarded ?? 0,
        monthSolves: myMonthAgg._count._all,
        monthDisqualified,
        monthRank: mRankIdx >= 0 ? mRankIdx + 1 : null,
        yearPoints: myYearAgg._sum.pointsAwarded ?? 0,
        yearSolves: myYearAgg._count._all,
        yearRank: yRankIdx >= 0 ? yRankIdx + 1 : null,
      };

      activeGame = activeRow ? await serializeGame(activeRow) : null;
      recentGames = recentRows.map((g) => ({
        id: g.id,
        difficulty: g.difficulty,
        status: g.status,
        mistakes: g.mistakes,
        hintsUsed: g.hintsUsed,
        ranked: g.ranked,
        pointsAwarded: g.pointsAwarded,
        durationSec: g.durationSec,
        disqualifyReason: g.disqualifyReason,
        patternHash: g.patternHash,
        startedAt: g.startedAt,
        finishedAt: g.finishedAt,
      }));
      eligibleWinnerAward = myAward
        ? {
            id: myAward.id,
            periodType: myAward.periodType,
            periodKey: myAward.periodKey,
            totalPoints: myAward.totalPoints,
            rewardType: myAward.rewardType,
            rewardSummary: myAward.rewardSummary,
            adExpiresAt: myAward.adExpiresAt,
            winnerAd: myAward.winnerAd,
          }
        : null;
    }

    res.json({
      ok: true,
      monthKey: mKey,
      yearKey: yKey,
      priorityOrder,
      activeDifficulty,
      rewardProgram: rewardConfig(),
      puzzleBank: {
        easy: easyCount,
        medium: mediumCount,
        hard: hardCount,
      },
      monthlyLeader: monthlyLeaderboard[0] ?? null,
      yearlyLeader: yearlyLeaderboard[0] ?? null,
      monthlyLeaderboard,
      yearlyLeaderboard,
      declaredAwards: declaredAwards.map((a) => ({
        id: a.id,
        periodType: a.periodType,
        periodKey: a.periodKey,
        winner: personCard(a.winner),
        solvesCount: a.solvesCount,
        hardSolvesCount: a.hardSolvesCount,
        disqualifiedCount: a.disqualifiedCount,
        totalPoints: a.totalPoints,
        rewardType: a.rewardType,
        rewardSummary: a.rewardSummary,
        adExpiresAt: a.adExpiresAt,
        declaredAt: a.declaredAt,
        hasLiveAd: Boolean(
          a.winnerAd?.active &&
            (!a.winnerAd.expiresAt || a.winnerAd.expiresAt.getTime() > now.getTime()),
        ),
      })),
      myStanding,
      activeGame,
      recentGames,
      eligibleWinnerAward,
    });
  } catch (err) {
    console.error("[sudoku/arena]", err);
    res.status(500).json({ ok: false, error: "Could not load Sudoku arena." });
  }
});

/** POST /v1/sudoku/rules-ack — record that this player saw the First-Time Championship & Disqualification Rules. */
sudokuRouter.post("/rules-ack", requireAuth, async (req: AuthedRequest, res) => {
  try {
    const me = req.auth!.user.id;
    const current = await prisma.user.findUnique({
      where: { id: me },
      select: { sudokuRulesSeenAt: true },
    });
    const now = new Date();
    if (!current?.sudokuRulesSeenAt) {
      await prisma.user.update({
        where: { id: me },
        data: { sudokuRulesSeenAt: now },
      });
      await createSudokuNotification(me, "sudoku_welcome");
    }
    res.json({ ok: true, rulesSeenAt: current?.sudokuRulesSeenAt ?? now });
  } catch (err) {
    console.error("[sudoku/rules-ack]", err);
    res.status(500).json({ ok: false, error: "Could not save rules confirmation." });
  }
});

/** POST /v1/sudoku/games/start — start a verified server Sudoku run. */
sudokuRouter.post("/games/start", requireAuth, startLimit, async (req: AuthedRequest, res) => {
  const parsed = startBodySchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({
      ok: false,
      error: parsed.error.issues[0]?.message || "Invalid game start options.",
    });
    return;
  }

  try {
    const me = req.auth!.user.id;
    const now = new Date();
    const difficulty: SudokuDifficulty =
      parsed.data.difficulty ??
      (parsed.data.useFeatured !== false ? featuredDifficultyForDate(now) : "medium");

    // Mark any unfinished active run as abandoned before starting a fresh run
    await prisma.sudokuGame.updateMany({
      where: { userId: me, status: "active" },
      data: {
        status: "abandoned",
        disqualifyReason: "abandoned_mid_run",
        finishedAt: now,
      },
    });

    const puzzle = await pickOrCreateVerifiedPuzzle(me, difficulty);
    const created = await prisma.sudokuGame.create({
      data: {
        userId: me,
        difficulty,
        easyPuzzleId: difficulty === "easy" ? puzzle.id : null,
        mediumPuzzleId: difficulty === "medium" ? puzzle.id : null,
        hardPuzzleId: difficulty === "hard" ? puzzle.id : null,
        patternHash: puzzle.patternHash,
        initialGrid: puzzle.initialGrid,
        solutionGrid: puzzle.solutionGrid,
        currentGrid: puzzle.initialGrid,
        notesGrid: JSON.stringify(emptyNotes()),
        monthKey: utcMonthKey(now),
        yearKey: utcYearKey(now),
      },
    });

    res.status(201).json({
      ok: true,
      game: await serializeGame(created),
    });
  } catch (err) {
    console.error("[sudoku/games/start]", err);
    res.status(500).json({ ok: false, error: "Could not start Sudoku game." });
  }
});

/** POST /v1/sudoku/games/:id/resign — end an active game cleanly. */
sudokuRouter.post("/games/:id/resign", requireAuth, async (req: AuthedRequest, res) => {
  try {
    const me = req.auth!.user.id;
    const id = String(req.params.id);
    const game = await prisma.sudokuGame.findFirst({ where: { id, userId: me } });
    if (!game) {
      res.status(404).json({ ok: false, error: "Game not found." });
      return;
    }
    if (game.status !== "active") {
      res.json({ ok: true, game: await serializeGame(game) });
      return;
    }
    const now = new Date();
    const durationSec = Math.max(1, Math.round((now.getTime() - game.startedAt.getTime()) / 1000));
    const updated = await prisma.sudokuGame.update({
      where: { id: game.id },
      data: {
        status: "abandoned",
        disqualifyReason: "resigned",
        durationSec,
        finishedAt: now,
      },
    });
    res.json({ ok: true, game: await serializeGame(updated) });
  } catch (err) {
    console.error("[sudoku/games/resign]", err);
    res.status(500).json({ ok: false, error: "Could not resign game." });
  }
});

/** POST /v1/sudoku/games/:id/move — server-validated move, 3-mistake disqualification, and championship scoring. */
sudokuRouter.post("/games/:id/move", requireAuth, moveLimit, async (req: AuthedRequest, res) => {
  const parsed = moveBodySchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({
      ok: false,
      error: parsed.error.issues[0]?.message || "Invalid move.",
    });
    return;
  }

  try {
    const me = req.auth!.user.id;
    const id = String(req.params.id);
    const game = await prisma.sudokuGame.findFirst({ where: { id, userId: me } });
    if (!game) {
      res.status(404).json({ ok: false, error: "Game not found." });
      return;
    }

    if (game.status !== "active") {
      res.status(409).json({
        ok: false,
        error:
          game.status === "disqualified"
            ? "Disqualified — 3 mistakes reached on this run."
            : "This game has already finished.",
        game: await serializeGame(game),
      });
      return;
    }

    const { cellIndex, value = 0, notesMode, notes, hint } = parsed.data;
    const initial = stringToGrid(game.initialGrid);
    if (initial[cellIndex] !== 0) {
      res.status(400).json({ ok: false, error: "Cannot edit a starting clue cell." });
      return;
    }

    const now = new Date();
    const durationSec = Math.max(1, Math.round((now.getTime() - game.startedAt.getTime()) / 1000));
    const current = stringToGrid(game.currentGrid);
    const notesGrid = parseNotesGrid(game.notesGrid);
    const solution = stringToGrid(game.solutionGrid);

    // Hint: fills the correct digit, marks run unranked (0 championship points) so prize competition stays 100% fair
    if (hint) {
      if (current[cellIndex] !== 0) {
        res.status(400).json({ ok: false, error: "Selected cell is already filled." });
        return;
      }
      const correctDigit = solution[cellIndex];
      current[cellIndex] = correctDigit;
      notesGrid[cellIndex] = [];
      const nextGridStr = current.join("");
      const completed = nextGridStr === game.solutionGrid;

      const updated = await prisma.sudokuGame.update({
        where: { id: game.id },
        data: {
          currentGrid: nextGridStr,
          notesGrid: JSON.stringify(notesGrid),
          hintsUsed: game.hintsUsed + 1,
          moveCount: game.moveCount + 1,
          ranked: false,
          disqualifyReason: completed ? "hint_used_unranked" : game.disqualifyReason,
          pointsAwarded: 0,
          durationSec,
          ...(completed ? { status: "solved", finishedAt: now } : {}),
        },
      });

      res.json({
        ok: true,
        game: await serializeGame(updated, {
          message: completed
            ? "Solved (Practice mode — hints disable Championship points)."
            : "Hint used — this run is now Practice mode (0 Championship points).",
        }),
      });
      return;
    }

    // Notes mode: never counts as a mistake
    if (notesMode) {
      if (current[cellIndex] !== 0) {
        res.status(400).json({ ok: false, error: "Clear the digit before adding pencil notes." });
        return;
      }
      notesGrid[cellIndex] = [...new Set(notes ?? [])].sort((a, b) => a - b);
      const updated = await prisma.sudokuGame.update({
        where: { id: game.id },
        data: {
          notesGrid: JSON.stringify(notesGrid),
          durationSec,
        },
      });
      res.json({ ok: true, game: await serializeGame(updated) });
      return;
    }

    // Erase cell
    if (value === 0) {
      current[cellIndex] = 0;
      notesGrid[cellIndex] = [];
      const updated = await prisma.sudokuGame.update({
        where: { id: game.id },
        data: {
          currentGrid: current.join(""),
          notesGrid: JSON.stringify(notesGrid),
          durationSec,
        },
      });
      res.json({ ok: true, game: await serializeGame(updated) });
      return;
    }

    // Wrong digit → server mistake counter; 3 mistakes = immediate Disqualification
    if (value !== solution[cellIndex]) {
      const mistakes = game.mistakes + 1;
      if (mistakes >= SUDOKU_MAX_MISTAKES) {
        const disqualified = await prisma.sudokuGame.update({
          where: { id: game.id },
          data: {
            mistakes,
            durationSec,
            pointsAwarded: 0,
            status: "disqualified",
            disqualifyReason: "three_mistakes",
            finishedAt: now,
          },
        });
        res.json({
          ok: true,
          incorrect: true,
          disqualified: true,
          game: await serializeGame(disqualified, {
            message:
              "Disqualified — 3 mistakes reached! Zero points awarded for this run. Start a fresh puzzle to compete.",
          }),
        });
        return;
      }

      const updated = await prisma.sudokuGame.update({
        where: { id: game.id },
        data: { mistakes, durationSec },
      });
      res.json({
        ok: true,
        incorrect: true,
        game: await serializeGame(updated, {
          message: `Wrong digit — mistake ${mistakes}/${SUDOKU_MAX_MISTAKES} (3 mistakes = Disqualified).`,
        }),
      });
      return;
    }

    // Correct digit!
    current[cellIndex] = value as 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
    notesGrid[cellIndex] = [];
    // Auto-clear that candidate digit from peer pencil notes (row, col, box)
    const row = Math.floor(cellIndex / 9);
    const col = cellIndex % 9;
    const br = Math.floor(row / 3) * 3;
    const bc = Math.floor(col / 3) * 3;
    for (let k = 0; k < 9; k++) {
      notesGrid[row * 9 + k] = notesGrid[row * 9 + k]!.filter((n) => n !== value);
      notesGrid[k * 9 + col] = notesGrid[k * 9 + col]!.filter((n) => n !== value);
    }
    for (let r = br; r < br + 3; r++) {
      for (let c = bc; c < bc + 3; c++) {
        notesGrid[r * 9 + c] = notesGrid[r * 9 + c]!.filter((n) => n !== value);
      }
    }

    const nextGridStr = current.join("");
    const nextMoveCount = game.moveCount + 1;

    if (nextGridStr === game.solutionGrid) {
      const clueCount = initial.filter((v) => v !== 0).length;
      const priorSolveCount = await prisma.sudokuGame.count({
        where: {
          userId: me,
          patternHash: game.patternHash,
          status: "solved",
          id: { not: game.id },
        },
      });

      // Claim first-solver credit atomically if unclaimed (and no hints used)
      let isFirstSolveClaim = false;
      if (game.hintsUsed === 0) {
        if (game.difficulty === "easy" && game.easyPuzzleId) {
          const r = await prisma.sudokuEasyPuzzle.updateMany({
            where: { id: game.easyPuzzleId, firstSolverId: null },
            data: { firstSolverId: me, firstSolvedAt: now },
          });
          isFirstSolveClaim = r.count > 0;
        } else if (game.difficulty === "medium" && game.mediumPuzzleId) {
          const r = await prisma.sudokuMediumPuzzle.updateMany({
            where: { id: game.mediumPuzzleId, firstSolverId: null },
            data: { firstSolverId: me, firstSolvedAt: now },
          });
          isFirstSolveClaim = r.count > 0;
        } else if (game.difficulty === "hard" && game.hardPuzzleId) {
          const r = await prisma.sudokuHardPuzzle.updateMany({
            where: { id: game.hardPuzzleId, firstSolverId: null },
            data: { firstSolverId: me, firstSolvedAt: now },
          });
          isFirstSolveClaim = r.count > 0;
        }
      }

      const evaluation = evaluateChampionshipSolve({
        difficulty: game.difficulty,
        clueCount,
        durationSec,
        moveCount: nextMoveCount,
        mistakes: game.mistakes,
        hintsUsed: game.hintsUsed,
        isFirstSolverClaim: isFirstSolveClaim,
        alreadySolvedPattern: priorSolveCount > 0,
      });

      // Undo first-solver claim if anti-cheat flagged the solve
      if (isFirstSolveClaim && !evaluation.verifiedFair) {
        isFirstSolveClaim = false;
        if (game.difficulty === "easy" && game.easyPuzzleId) {
          await prisma.sudokuEasyPuzzle.updateMany({
            where: { id: game.easyPuzzleId, firstSolverId: me },
            data: { firstSolverId: null, firstSolvedAt: null },
          });
        } else if (game.difficulty === "medium" && game.mediumPuzzleId) {
          await prisma.sudokuMediumPuzzle.updateMany({
            where: { id: game.mediumPuzzleId, firstSolverId: me },
            data: { firstSolverId: null, firstSolvedAt: null },
          });
        } else if (game.difficulty === "hard" && game.hardPuzzleId) {
          await prisma.sudokuHardPuzzle.updateMany({
            where: { id: game.hardPuzzleId, firstSolverId: me },
            data: { firstSolverId: null, firstSolvedAt: null },
          });
        }
      }

      if (isFirstSolveClaim) {
        await createSudokuNotification(me, "sudoku_first_solver");
      }

      const solved = await prisma.sudokuGame.update({
        where: { id: game.id },
        data: {
          currentGrid: nextGridStr,
          notesGrid: JSON.stringify(notesGrid),
          moveCount: nextMoveCount,
          durationSec,
          status: "solved",
          ranked: evaluation.ranked,
          verifiedFair: evaluation.verifiedFair,
          disqualifyReason: evaluation.disqualifyReason,
          pointsAwarded: evaluation.pointsAwarded,
          finishedAt: now,
        },
      });

      // Auto-prepare the next escalated puzzle (Easy → Medium → Hard)
      const harder = nextHarderDifficulty(game.difficulty);
      const nextPuzzle = await pickOrCreateVerifiedPuzzle(
        me,
        harder,
        game.difficulty === "hard" ? 2 : 0,
      );
      const nextGame = await prisma.sudokuGame.create({
        data: {
          userId: me,
          difficulty: harder,
          easyPuzzleId: harder === "easy" ? nextPuzzle.id : null,
          mediumPuzzleId: harder === "medium" ? nextPuzzle.id : null,
          hardPuzzleId: harder === "hard" ? nextPuzzle.id : null,
          patternHash: nextPuzzle.patternHash,
          initialGrid: nextPuzzle.initialGrid,
          solutionGrid: nextPuzzle.solutionGrid,
          currentGrid: nextPuzzle.initialGrid,
          notesGrid: JSON.stringify(emptyNotes()),
          monthKey: utcMonthKey(now),
          yearKey: utcYearKey(now),
        },
      });

      const msg = !evaluation.verifiedFair
        ? "Solved — flagged as unranked by fair-play speed check."
        : evaluation.pointsAwarded > 0
          ? isFirstSolveClaim
            ? `Solved! +${evaluation.pointsAwarded} Championship pts & First-Solver Pattern claimed!`
            : `Solved! +${evaluation.pointsAwarded} Championship pts — climbing to ${harder.toUpperCase()}.`
          : "Solved (Practice / repeat pattern — 0 Championship pts).";

      res.json({
        ok: true,
        game: await serializeGame(solved, {
          isFirstSolveClaim,
          scoreBreakdown: evaluation.breakdown,
          message: msg,
          nextGame: await serializeGame(nextGame),
        }),
      });
      return;
    }

    const updated = await prisma.sudokuGame.update({
      where: { id: game.id },
      data: {
        currentGrid: nextGridStr,
        notesGrid: JSON.stringify(notesGrid),
        moveCount: nextMoveCount,
        durationSec,
      },
    });

    res.json({ ok: true, game: await serializeGame(updated) });
  } catch (err) {
    console.error("[sudoku/games/move]", err);
    res.status(500).json({ ok: false, error: "Could not apply Sudoku move." });
  }
});

/** GET /v1/sudoku/users/:userId — public Sudoku player profile & pattern credits. */
sudokuRouter.get("/users/:userId", optionalAuth, profileLimit, async (req: AuthedRequest, res) => {
  try {
    const userId = String(req.params.userId);
    const user = await prisma.user.findFirst({ where: { id: userId, disabledAt: null } });
    if (!user) {
      res.status(404).json({ ok: false, error: "Player not found." });
      return;
    }

    const now = new Date();
    const mKey = utcMonthKey(now);
    const yKey = utcYearKey(now);

    const [
      gamesPlayed,
      totalSolved,
      disqualified,
      easySolved,
      mediumSolved,
      hardSolved,
      monthAgg,
      yearAgg,
      easyFirsts,
      mediumFirsts,
      hardFirsts,
      awards,
      recentGames,
      solveDays,
    ] = await Promise.all([
      prisma.sudokuGame.count({ where: { userId } }),
      prisma.sudokuGame.count({ where: { userId, status: "solved" } }),
      prisma.sudokuGame.count({ where: { userId, status: "disqualified" } }),
      prisma.sudokuGame.count({ where: { userId, status: "solved", difficulty: "easy" } }),
      prisma.sudokuGame.count({ where: { userId, status: "solved", difficulty: "medium" } }),
      prisma.sudokuGame.count({ where: { userId, status: "solved", difficulty: "hard" } }),
      prisma.sudokuGame.aggregate({
        where: { userId, monthKey: mKey, status: "solved", ranked: true, verifiedFair: true },
        _sum: { pointsAwarded: true },
        _count: { _all: true },
      }),
      prisma.sudokuGame.aggregate({
        where: { userId, yearKey: yKey, status: "solved", ranked: true, verifiedFair: true },
        _sum: { pointsAwarded: true },
        _count: { _all: true },
      }),
      prisma.sudokuEasyPuzzle.findMany({
        where: { firstSolverId: userId },
        orderBy: { firstSolvedAt: "desc" },
        take: 25,
      }),
      prisma.sudokuMediumPuzzle.findMany({
        where: { firstSolverId: userId },
        orderBy: { firstSolvedAt: "desc" },
        take: 25,
      }),
      prisma.sudokuHardPuzzle.findMany({
        where: { firstSolverId: userId },
        orderBy: { firstSolvedAt: "desc" },
        take: 25,
      }),
      prisma.sudokuChampionAward.findMany({
        where: { winnerUserId: userId },
        orderBy: { declaredAt: "desc" },
      }),
      prisma.sudokuGame.findMany({
        where: { userId },
        orderBy: { startedAt: "desc" },
        take: 20,
      }),
      prisma.sudokuGame.findMany({
        where: { userId, status: "solved", finishedAt: { not: null } },
        select: { finishedAt: true },
        orderBy: { finishedAt: "desc" },
        take: 120,
      }),
    ]);

    const days = new Set(solveDays.map((s) => s.finishedAt!.toISOString().slice(0, 10)));
    let streak = 0;
    const cursor = new Date();
    for (;;) {
      const k = cursor.toISOString().slice(0, 10);
      if (!days.has(k)) break;
      streak += 1;
      cursor.setUTCDate(cursor.getUTCDate() - 1);
    }

    const firstSolvedPatterns = [
      ...easyFirsts.map((p) => ({
        id: p.id,
        difficulty: "easy" as const,
        patternHash: p.patternHash,
        badge: p.patternHash.slice(0, 8).toUpperCase(),
        challengeRating: p.challengeRating,
        firstSolvedAt: p.firstSolvedAt,
      })),
      ...mediumFirsts.map((p) => ({
        id: p.id,
        difficulty: "medium" as const,
        patternHash: p.patternHash,
        badge: p.patternHash.slice(0, 8).toUpperCase(),
        challengeRating: p.challengeRating,
        firstSolvedAt: p.firstSolvedAt,
      })),
      ...hardFirsts.map((p) => ({
        id: p.id,
        difficulty: "hard" as const,
        patternHash: p.patternHash,
        badge: p.patternHash.slice(0, 8).toUpperCase(),
        challengeRating: p.challengeRating,
        firstSolvedAt: p.firstSolvedAt,
      })),
    ].sort(
      (a, b) =>
        (b.firstSolvedAt?.getTime() ?? 0) - (a.firstSolvedAt?.getTime() ?? 0),
    );

    res.json({
      ok: true,
      isMe: req.auth?.user.id === userId,
      profile: publicProfile(user),
      stats: {
        gamesPlayed,
        totalSolved,
        disqualified,
        easySolved,
        mediumSolved,
        hardSolved,
        currentStreak: streak,
        solvesThisMonth: monthAgg._count._all,
        monthPoints: monthAgg._sum.pointsAwarded ?? 0,
        yearPoints: yearAgg._sum.pointsAwarded ?? 0,
      },
      awards: awards.map((a) => ({
        id: a.id,
        periodType: a.periodType,
        periodKey: a.periodKey,
        totalPoints: a.totalPoints,
        rewardType: a.rewardType,
        rewardSummary: a.rewardSummary,
        declaredAt: a.declaredAt,
      })),
      firstSolvedPatterns: firstSolvedPatterns.slice(0, 40),
      recentGames: recentGames.map((g) => ({
        id: g.id,
        difficulty: g.difficulty,
        status: g.status,
        mistakes: g.mistakes,
        hintsUsed: g.hintsUsed,
        pointsAwarded: g.pointsAwarded,
        durationSec: g.durationSec,
        disqualifyReason: g.disqualifyReason,
        patternHash: g.patternHash,
        startedAt: g.startedAt,
        finishedAt: g.finishedAt,
      })),
    });
  } catch (err) {
    console.error("[sudoku/users]", err);
    res.status(500).json({ ok: false, error: "Could not load Sudoku profile." });
  }
});

/** GET /v1/sudoku/notifications — in-app notifications for Sudoku + ecosystem account. */
sudokuRouter.get("/notifications", requireAuth, async (req: AuthedRequest, res) => {
  const me = req.auth!.user.id;
  const limitRaw = Number(req.query.limit);
  const limit = Number.isInteger(limitRaw) && limitRaw >= 1 && limitRaw <= 50 ? limitRaw : 25;

  const [rows, unread] = await Promise.all([
    prisma.notification.findMany({
      where: { userId: me, app: "sudoku" },
      orderBy: { createdAt: "desc" },
      take: limit,
      include: { actor: { select: personCardSelect } },
    }),
    prisma.notification.count({
      where: { userId: me, app: "sudoku", readAt: null },
    }),
  ]);

  res.json({
    ok: true,
    unread,
    notifications: rows.map((r) => ({
      id: r.id,
      type: r.type,
      readAt: r.readAt,
      createdAt: r.createdAt,
      actor: r.actor ? personCard(r.actor) : null,
    })),
  });
});

/** POST /v1/sudoku/notifications/read — mark Sudoku notifications read. */
sudokuRouter.post("/notifications/read", requireAuth, async (req: AuthedRequest, res) => {
  const parsed = z
    .object({ ids: z.array(idSchema).max(100).optional() })
    .strict()
    .safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: "Send { ids?: string[] }." });
    return;
  }
  const me = req.auth!.user.id;
  const { count } = await prisma.notification.updateMany({
    where: {
      userId: me,
      app: "sudoku",
      readAt: null,
      ...(parsed.data.ids ? { id: { in: parsed.data.ids } } : {}),
    },
    data: { readAt: new Date() },
  });
  res.json({ ok: true, marked: count });
});

/**
 * POST /v1/sudoku/winner-ad
 * Declared Monthly / Yearly Champions publish or update their 1-Month Free Winner Ad,
 * which rotates across all other wpseemol ecosystem sites (`locate`, `tic-tac-toe`, `social`, `photoshop`).
 */
sudokuRouter.post("/winner-ad", requireAuth, winnerAdLimit, async (req: AuthedRequest, res) => {
  const parsed = winnerAdSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({
      ok: false,
      error: parsed.error.issues[0]?.message || "Validation failed.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    });
    return;
  }

  try {
    const me = req.auth!.user.id;
    const now = new Date();

    const award = await prisma.sudokuChampionAward.findFirst({
      where: {
        winnerUserId: me,
        ...(parsed.data.awardId ? { id: parsed.data.awardId } : {}),
        OR: [{ adExpiresAt: null }, { adExpiresAt: { gt: now } }],
      },
      orderBy: { declaredAt: "desc" },
    });

    if (!award) {
      res.status(403).json({
        ok: false,
        error:
          "Only an active Monthly or Yearly Sudoku Champion within their 30-day reward window can publish a Winner Ad.",
      });
      return;
    }

    const expiresAt =
      award.adExpiresAt ?? new Date(now.getTime() + 30 * 24 * 3600 * 1000);
    const label =
      award.periodType === "year"
        ? `Sudoku ${award.periodKey} Champion`
        : `Sudoku ${award.periodKey} Winner`;
    const cta = parsed.data.cta || "Visit site";
    const mediaUrl = parsed.data.mediaUrl ? parsed.data.mediaUrl : null;

    let ad;
    if (award.winnerAdId) {
      ad = await prisma.ad.update({
        where: { id: award.winnerAdId },
        data: {
          design: parsed.data.design,
          label,
          headline: parsed.data.headline,
          body: parsed.data.body,
          cta,
          url: parsed.data.url,
          mediaUrl,
          active: true,
          expiresAt,
        },
      });
    } else {
      ad = await prisma.ad.create({
        data: {
          advertiser: "sudoku",
          kind: "partner",
          design: parsed.data.design,
          format: "card",
          label,
          headline: parsed.data.headline,
          body: parsed.data.body,
          cta,
          url: parsed.data.url,
          mediaUrl,
          active: true,
          ownerUserId: me,
          expiresAt,
        },
      });
      await prisma.sudokuChampionAward.update({
        where: { id: award.id },
        data: { winnerAdId: ad.id, adExpiresAt: expiresAt },
      });
      await createSudokuNotification(me, "sudoku_winner_ad_live");
    }

    res.json({
      ok: true,
      ad: {
        id: ad.id,
        headline: ad.headline,
        body: ad.body,
        cta: ad.cta,
        url: ad.url,
        mediaUrl: ad.mediaUrl,
        design: ad.design,
        active: ad.active,
        expiresAt: ad.expiresAt,
      },
    });
  } catch (err) {
    console.error("[sudoku/winner-ad]", err);
    res.status(500).json({ ok: false, error: "Could not save Winner Ad." });
  }
});

export default sudokuRouter;
