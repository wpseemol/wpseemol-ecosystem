import { Prisma } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";
import { prisma } from "@/db";
import { personCard, personCardSelect } from "@/lib/public-card";
import { computeRecord, historyItem, type GameWithPlayers } from "@/routes/v1/tictactoe-history";
import { parseBoard } from "@/lib/ttt-engine";
import { cleanText, idSchema, rejectBadId } from "@/lib/validation";
import { paramId } from "@/routes/v1/admin-dashboard/params";

/**
 * Tic-tac-toe game history. Nothing is deleted automatically — the admin
 * removes games here (one, a selection, or stale unfinished ones).
 */
const router: Router = Router();
router.param("id", rejectBadId);

const listQuery = z.object({
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
  mode: z.enum(["ai", "pvp", "ai_channel"]).optional(),
  status: z.enum(["waiting", "active", "finished", "abandoned"]).optional(),
  difficulty: z.enum(["easy", "medium", "hard"]).optional(),
  q: z.string().max(100).optional(),
});

function moves(raw: string): number {
  try {
    const v = JSON.parse(raw) as unknown;
    return Array.isArray(v) ? v.length : 0;
  } catch {
    return 0;
  }
}

/** GET /v1/admin-dashboard/games?page&pageSize&mode&status&difficulty&q */
router.get("/games", async (req, res) => {
  const parsed = listQuery.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: parsed.error.issues[0]?.message || "Invalid filters." });
    return;
  }
  const { page, pageSize, mode, status, difficulty } = parsed.data;
  const q = cleanText(parsed.data.q ?? "").slice(0, 100);
  const playerMatch: Prisma.UserWhereInput | undefined = q
    ? {
        OR: [
          { email: { contains: q, mode: "insensitive" } },
          { name: { contains: q, mode: "insensitive" } },
          { username: { contains: q, mode: "insensitive" } },
        ],
      }
    : undefined;
  const where: Prisma.GameWhereInput = {
    ...(mode ? { mode } : {}),
    ...(status ? { status } : {}),
    ...(difficulty ? { aiDifficulty: difficulty } : {}),
    ...(playerMatch ? { OR: [{ playerX: playerMatch }, { playerO: playerMatch }] } : {}),
  };

  try {
    const [total, rows, byStatus, byMode] = await Promise.all([
      prisma.game.count({ where }),
      prisma.game.findMany({
        where,
        include: {
          playerX: { select: { ...personCardSelect, email: true } },
          playerO: { select: { ...personCardSelect, email: true } },
          _count: { select: { shares: true } },
        },
        orderBy: { updatedAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      prisma.game.groupBy({ by: ["status"], _count: { _all: true } }),
      prisma.game.groupBy({ by: ["mode"], _count: { _all: true } }),
    ]);

    const player = (u: (Parameters<typeof personCard>[0] & { email: string }) | null) =>
      u ? { ...personCard(u), email: u.email } : null;

    res.json({
      ok: true,
      total,
      page,
      pageSize,
      pages: Math.max(1, Math.ceil(total / pageSize)),
      summary: {
        byStatus: Object.fromEntries(byStatus.map((r) => [r.status, r._count._all])),
        byMode: Object.fromEntries(byMode.map((r) => [r.mode, r._count._all])),
      },
      games: rows.map((g) => ({
        id: g.id,
        mode: g.mode,
        status: g.status,
        winner: g.winner,
        aiPlaysAs: g.aiPlaysAs,
        aiDifficulty: g.aiDifficulty,
        board: parseBoard(g.board),
        moves: moves(g.moveHistory),
        playerX: player(g.playerX),
        playerO: player(g.playerO),
        shares: g._count.shares,
        createdAt: g.createdAt,
        updatedAt: g.updatedAt,
        finishedAt: g.finishedAt,
      })),
    });
  } catch (err) {
    console.error("[admin/games]", err);
    res.status(500).json({ ok: false, error: "Could not list games." });
  }
});

router.param("userId", rejectBadId);

const playersQuery = z.object({
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
  sort: z.enum(["wins", "played", "winRate", "recent"]).default("wins"),
  q: z.string().max(100).optional(),
});

type PlayerAggRow = {
  id: string;
  played: number;
  wins: number;
  losses: number;
  draws: number;
  aiWins: number;
  onlineWins: number;
  lastPlayedAt: Date | null;
};

/**
 * GET /v1/admin-dashboard/games/players?page&pageSize&sort=wins|played|winRate|recent&q
 * Leaderboard from finished games (each human seat counts; AI seats have no player).
 */
router.get("/games/players", async (req, res) => {
  const parsed = playersQuery.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: parsed.error.issues[0]?.message || "Invalid filters." });
    return;
  }
  const { page, pageSize, sort } = parsed.data;
  const q = cleanText(parsed.data.q ?? "").slice(0, 100);
  const like = `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
  const search = q
    ? Prisma.sql`WHERE u."email" ILIKE ${like} OR u."name" ILIKE ${like} OR u."username" ILIKE ${like}`
    : Prisma.empty;
  const played = Prisma.sql`COUNT(*)`;
  const wins = Prisma.sql`COUNT(*) FILTER (WHERE s.won)`;
  const order =
    sort === "played"
      ? Prisma.sql`${played} DESC, ${wins} DESC`
      : sort === "winRate"
        ? Prisma.sql`(${wins}::float / ${played}) DESC, ${played} DESC`
        : sort === "recent"
          ? Prisma.sql`MAX(s.at) DESC`
          : Prisma.sql`${wins} DESC, ${played} ASC`;

  const seats = Prisma.sql`
    SELECT g."playerXId" AS uid, g."mode", (g."winner" = 'X') AS won, (g."winner" = 'O') AS lost,
           (g."winner" = 'draw') AS drew, COALESCE(g."finishedAt", g."updatedAt") AS at
      FROM "Game" g WHERE g."status" = 'finished' AND g."playerXId" IS NOT NULL
    UNION ALL
    SELECT g."playerOId", g."mode", (g."winner" = 'O'), (g."winner" = 'X'),
           (g."winner" = 'draw'), COALESCE(g."finishedAt", g."updatedAt")
      FROM "Game" g WHERE g."status" = 'finished' AND g."playerOId" IS NOT NULL`;

  try {
    const [rows, totals] = await Promise.all([
      prisma.$queryRaw<PlayerAggRow[]>`
        SELECT u."id",
               COUNT(*)::int AS "played",
               COUNT(*) FILTER (WHERE s.won)::int AS "wins",
               COUNT(*) FILTER (WHERE s.lost)::int AS "losses",
               COUNT(*) FILTER (WHERE s.drew)::int AS "draws",
               COUNT(*) FILTER (WHERE s.won AND s."mode" = 'ai')::int AS "aiWins",
               COUNT(*) FILTER (WHERE s.won AND s."mode" = 'pvp')::int AS "onlineWins",
               MAX(s.at) AS "lastPlayedAt"
          FROM (${seats}) s JOIN "User" u ON u."id" = s.uid
          ${search}
         GROUP BY u."id"
         ORDER BY ${order}, u."id"
         LIMIT ${pageSize} OFFSET ${(page - 1) * pageSize}`,
      prisma.$queryRaw<{ n: number }[]>`
        SELECT COUNT(DISTINCT u."id")::int AS n
          FROM (${seats}) s JOIN "User" u ON u."id" = s.uid
          ${search}`,
    ]);

    const users = await prisma.user.findMany({
      where: { id: { in: rows.map((r) => r.id) } },
      select: { ...personCardSelect, email: true },
    });
    const byId = new Map(users.map((u) => [u.id, u]));
    const total = totals[0]?.n ?? 0;

    res.json({
      ok: true,
      total,
      page,
      pageSize,
      pages: Math.max(1, Math.ceil(total / pageSize)),
      players: rows.flatMap((r) => {
        const u = byId.get(r.id);
        if (!u) return [];
        return [
          {
            player: { ...personCard(u), email: u.email },
            played: r.played,
            wins: r.wins,
            losses: r.losses,
            draws: r.draws,
            aiWins: r.aiWins,
            onlineWins: r.onlineWins,
            winRate: r.played ? Math.round((r.wins / r.played) * 100) : 0,
            lastPlayedAt: r.lastPlayedAt,
          },
        ];
      }),
    });
  } catch (err) {
    console.error("[admin/games/players]", err);
    res.status(500).json({ ok: false, error: "Could not load players." });
  }
});

/** GET /v1/admin-dashboard/games/players/:userId — full record + last 20 finished games. */
router.get("/games/players/:userId", async (req, res) => {
  const id = paramId(req.params.userId);
  try {
    const user = await prisma.user.findUnique({
      where: { id },
      select: { ...personCardSelect, email: true, createdAt: true },
    });
    if (!user) {
      res.status(404).json({ ok: false, error: "Player not found." });
      return;
    }
    const where: Prisma.GameWhereInput = { status: "finished", OR: [{ playerXId: id }, { playerOId: id }] };
    const [record, recent, unfinished] = await Promise.all([
      computeRecord(id),
      prisma.game.findMany({
        where,
        include: { playerX: { select: personCardSelect }, playerO: { select: personCardSelect } },
        orderBy: [{ finishedAt: { sort: "desc", nulls: "last" } }, { updatedAt: "desc" }],
        take: 20,
      }),
      prisma.game.count({ where: { status: { not: "finished" }, OR: [{ playerXId: id }, { playerOId: id }] } }),
    ]);
    res.json({
      ok: true,
      player: { ...personCard(user), email: user.email, joinedAt: user.createdAt },
      record,
      unfinished,
      recent: recent.map((g) => historyItem(g as GameWithPlayers, id)),
    });
  } catch (err) {
    console.error("[admin/games/player]", err);
    res.status(500).json({ ok: false, error: "Could not load player." });
  }
});

/** DELETE /v1/admin-dashboard/games/:id — removes the game (and any shared card of it). */
router.delete("/games/:id", async (req, res) => {
  const { count } = await prisma.game.deleteMany({ where: { id: paramId(req.params.id) } });
  if (!count) {
    res.status(404).json({ ok: false, error: "Game not found." });
    return;
  }
  res.json({ ok: true, deleted: count });
});

const bulkSchema = z.object({ ids: z.array(idSchema).min(1).max(200) }).strict();

/** POST /v1/admin-dashboard/games/bulk-delete — { ids: [...] } */
router.post("/games/bulk-delete", async (req, res) => {
  const parsed = bulkSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: "Send { ids: [...] } (1–200 game ids)." });
    return;
  }
  const { count } = await prisma.game.deleteMany({ where: { id: { in: parsed.data.ids } } });
  res.json({ ok: true, deleted: count });
});

const cleanupSchema = z
  .object({
    olderThanDays: z.number().int().min(1).max(3650),
    statuses: z.array(z.enum(["waiting", "active", "abandoned", "finished"])).min(1).max(4),
    dryRun: z.boolean().optional(),
  })
  .strict();

/**
 * POST /v1/admin-dashboard/games/cleanup — { olderThanDays, statuses, dryRun? }
 * Removes games with those statuses not touched for N days. `dryRun` only counts.
 */
router.post("/games/cleanup", async (req, res) => {
  const parsed = cleanupSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: parsed.error.issues[0]?.message || "Invalid cleanup request." });
    return;
  }
  const { olderThanDays, statuses, dryRun } = parsed.data;
  const where: Prisma.GameWhereInput = {
    status: { in: statuses },
    updatedAt: { lt: new Date(Date.now() - olderThanDays * 24 * 3600 * 1000) },
  };
  if (dryRun) {
    res.json({ ok: true, matched: await prisma.game.count({ where }), deleted: 0 });
    return;
  }
  const { count } = await prisma.game.deleteMany({ where });
  res.json({ ok: true, matched: count, deleted: count });
});

export default router;
