import type { Difficulty } from "@/generated/prisma";
import { prisma } from "./db";
import { monthKey } from "./sudoku/types";

/** Deterministic monthly priority rotation across EASY / MEDIUM / HARD. */
export function priorityOrderForMonth(key: string): Difficulty[] {
  const seed = [...key].reduce((a, c) => a + c.charCodeAt(0), 0);
  const base: Difficulty[] = ["EASY", "MEDIUM", "HARD"];
  const shift = seed % 3;
  return [...base.slice(shift), ...base.slice(0, shift)];
}

export function featuredDifficulty(order: Difficulty[], date = new Date()): Difficulty {
  // Split the month into thirds by day-of-month
  const day = date.getUTCDate();
  const idx = day <= 10 ? 0 : day <= 20 ? 1 : 2;
  return order[idx] ?? order[0] ?? "MEDIUM";
}

export async function ensureMonthlyRotation(date = new Date()) {
  const key = monthKey(date);
  const existing = await prisma.monthlyRotation.findUnique({
    where: { monthKey: key },
    include: {
      winner: {
        select: {
          id: true,
          displayName: true,
          username: true,
          avatarUrl: true,
        },
      },
    },
  });
  if (existing) {
    const order = JSON.parse(existing.priorityOrder) as Difficulty[];
    const active = featuredDifficulty(order, date);
    if (active !== existing.activeDifficulty) {
      return prisma.monthlyRotation.update({
        where: { id: existing.id },
        data: { activeDifficulty: active },
        include: {
          winner: {
            select: {
              id: true,
              displayName: true,
              username: true,
              avatarUrl: true,
            },
          },
        },
      });
    }
    return existing;
  }

  const order = priorityOrderForMonth(key);
  return prisma.monthlyRotation.create({
    data: {
      monthKey: key,
      priorityOrder: JSON.stringify(order),
      activeDifficulty: featuredDifficulty(order, date),
    },
    include: {
      winner: {
        select: {
          id: true,
          displayName: true,
          username: true,
          avatarUrl: true,
        },
      },
    },
  });
}

/** Recompute monthly winner from verified SOLVED sessions this calendar month. */
export async function recomputeMonthlyWinner(month = monthKey()) {
  const [y, m] = month.split("-").map(Number);
  const start = new Date(Date.UTC(y, m - 1, 1));
  const end = new Date(Date.UTC(y, m, 1));

  const solved = await prisma.gameSession.findMany({
    where: {
      status: "SOLVED",
      completedAt: { gte: start, lt: end },
    },
    select: {
      userId: true,
      elapsedSeconds: true,
      difficulty: true,
    },
  });

  if (!solved.length) return null;

  const scores = new Map<
    string,
    { solves: number; points: number; bestTime: number }
  >();

  for (const s of solved) {
    const diffPts =
      s.difficulty === "HARD" ? 3 : s.difficulty === "MEDIUM" ? 2 : 1;
    const cur = scores.get(s.userId) ?? {
      solves: 0,
      points: 0,
      bestTime: Number.POSITIVE_INFINITY,
    };
    cur.solves += 1;
    cur.points += diffPts * 100 + Math.max(0, 300 - s.elapsedSeconds);
    cur.bestTime = Math.min(cur.bestTime, s.elapsedSeconds);
    scores.set(s.userId, cur);
  }

  let winnerId: string | null = null;
  let best = -1;
  for (const [uid, sc] of scores) {
    if (sc.points > best) {
      best = sc.points;
      winnerId = uid;
    }
  }

  if (!winnerId) return null;

  await prisma.monthlyRotation.upsert({
    where: { monthKey: month },
    create: {
      monthKey: month,
      priorityOrder: JSON.stringify(priorityOrderForMonth(month)),
      activeDifficulty: featuredDifficulty(priorityOrderForMonth(month)),
      winnerUserId: winnerId,
    },
    update: { winnerUserId: winnerId },
  });

  return winnerId;
}
