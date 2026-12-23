import type { Prisma } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";
import { prisma } from "@/db";
import { personCard, personCardSelect } from "@/lib/public-card";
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
