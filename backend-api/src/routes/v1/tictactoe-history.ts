import type { Game, Prisma } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";
import { prisma } from "@/db";
import { personCard, personCardSelect } from "@/lib/public-card";
import { parseBoard, winningLine } from "@/lib/ttt-engine";
import { rejectBadId } from "@/lib/validation";
import { requireAuth, type AuthedRequest } from "@/middleware/auth";
import { rateLimit } from "@/middleware/rate-limit";

/**
 * Tic-tac-toe record + history + shared result cards. Finished games are kept
 * for good (only an admin deletes them); shares are frozen snapshots the
 * player chose to publish, public by id (ready for social posts).
 */
const router: Router = Router();
router.param("id", rejectBadId);
router.param("shareId", rejectBadId);

const shareLimit = rateLimit({ name: "ttt-share", windowMs: 10 * 60_000, max: 30 });

type Outcome = "win" | "loss" | "draw";
type Difficulty = "easy" | "medium" | "hard";

type Card = ReturnType<typeof personCard>;
export type GameWithPlayers = Game & {
  playerX: Parameters<typeof personCard>[0] | null;
  playerO: Parameters<typeof personCard>[0] | null;
};

function moveCount(raw: string): number {
  try {
    const v = JSON.parse(raw) as unknown;
    return Array.isArray(v) ? v.length : 0;
  } catch {
    return 0;
  }
}

function myMarkIn(g: Pick<Game, "playerXId" | "playerOId">, me: string): "X" | "O" | null {
  return g.playerXId === me ? "X" : g.playerOId === me ? "O" : null;
}

function outcomeFor(g: Pick<Game, "winner">, mark: "X" | "O"): Outcome | null {
  if (g.winner === "draw") return "draw";
  if (g.winner === "X" || g.winner === "O") return g.winner === mark ? "win" : "loss";
  return null;
}

function opponentOf(g: GameWithPlayers, mark: "X" | "O") {
  if (g.aiPlaysAs && g.aiPlaysAs !== mark) {
    return { kind: "ai" as const, label: g.aiDifficulty ? `AI · ${g.aiDifficulty}` : "AI", player: null };
  }
  const other = mark === "X" ? g.playerO : g.playerX;
  const card = other ? personCard(other) : null;
  return {
    kind: "player" as const,
    label: card ? card.username || card.firstName || card.name || "Player" : "Player",
    player: card,
  };
}

/** One finished game from the viewer's side. */
export function historyItem(g: GameWithPlayers, me: string) {
  const mark = myMarkIn(g, me)!;
  const board = parseBoard(g.board);
  return {
    id: g.id,
    mode: g.mode,
    aiDifficulty: g.aiDifficulty ?? null,
    myMark: mark,
    outcome: outcomeFor(g, mark),
    winner: g.winner,
    board,
    winningLine: winningLine(board),
    moves: moveCount(g.moveHistory),
    opponent: opponentOf(g, mark),
    createdAt: g.createdAt,
    finishedAt: g.finishedAt ?? g.updatedAt,
  };
}

type Bucket = { played: number; wins: number; losses: number; draws: number; winRate: number };

function emptyBucket(): Bucket {
  return { played: 0, wins: 0, losses: 0, draws: 0, winRate: 0 };
}

function add(b: Bucket, o: Outcome) {
  b.played++;
  if (o === "win") b.wins++;
  else if (o === "loss") b.losses++;
  else b.draws++;
}

function finishRate(b: Bucket) {
  b.winRate = b.played ? Math.round((b.wins / b.played) * 100) : 0;
}

/** Whole record for one player, computed from their finished games. */
export async function computeRecord(me: string) {
  const rows = await prisma.game.findMany({
    where: { status: "finished", OR: [{ playerXId: me }, { playerOId: me }] },
    select: {
      mode: true,
      aiDifficulty: true,
      aiPlaysAs: true,
      winner: true,
      playerXId: true,
      playerOId: true,
      moveHistory: true,
      finishedAt: true,
      updatedAt: true,
    },
    orderBy: [{ finishedAt: "asc" }, { updatedAt: "asc" }],
    take: 50_000,
  });

  const overall = emptyBucket();
  const vsAi: Record<Difficulty, Bucket> = { easy: emptyBucket(), medium: emptyBucket(), hard: emptyBucket() };
  const online = emptyBucket();
  const channel = emptyBucket();
  let bestWinStreak = 0;
  let run = 0;
  let current: { kind: Outcome; count: number } | null = null;
  let fastestWin: number | null = null;
  const recent: Outcome[] = [];

  for (const g of rows) {
    const mark = myMarkIn(g, me);
    if (!mark) continue;
    const o = outcomeFor(g, mark);
    if (!o) continue;
    add(overall, o);
    if (g.mode === "ai") add(vsAi[(g.aiDifficulty ?? "hard") as Difficulty], o);
    else if (g.mode === "pvp") add(online, o);
    else add(channel, o);

    run = o === "win" ? run + 1 : 0;
    bestWinStreak = Math.max(bestWinStreak, run);
    current = current && current.kind === o ? { kind: o, count: current.count + 1 } : { kind: o, count: 1 };
    if (o === "win") {
      const moves = moveCount(g.moveHistory);
      if (moves && (fastestWin === null || moves < fastestWin)) fastestWin = moves;
    }
    recent.push(o);
  }

  for (const b of [overall, online, channel, ...Object.values(vsAi)]) finishRate(b);

  return {
    overall,
    vsAi,
    online,
    channel,
    currentStreak: current,
    bestWinStreak,
    fastestWin,
    hardUnbeaten: vsAi.hard.played > 0 && vsAi.hard.losses === 0,
    recent: recent.slice(-10).reverse(),
    firstPlayedAt: rows[0]?.finishedAt ?? rows[0]?.updatedAt ?? null,
    lastPlayedAt: rows.at(-1)?.finishedAt ?? rows.at(-1)?.updatedAt ?? null,
  };
}

/** GET /v1/tictactoe/stats — my win / loss / draw record. */
router.get("/stats", requireAuth, async (req: AuthedRequest, res) => {
  res.json({ ok: true, record: await computeRecord(req.auth!.user.id) });
});

const historyQuery = z.object({
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
  result: z.enum(["win", "loss", "draw"]).optional(),
  mode: z.enum(["ai", "pvp", "ai_channel"]).optional(),
  difficulty: z.enum(["easy", "medium", "hard"]).optional(),
});

/** GET /v1/tictactoe/history?page&pageSize&result&mode&difficulty — every finished game, newest first. */
router.get("/history", requireAuth, async (req: AuthedRequest, res) => {
  const q = historyQuery.safeParse(req.query);
  if (!q.success) {
    res.status(400).json({ ok: false, error: q.error.issues[0]?.message || "Invalid filters." });
    return;
  }
  const me = req.auth!.user.id;
  const { page, pageSize, result, mode, difficulty } = q.data;

  const mine: Prisma.GameWhereInput = { OR: [{ playerXId: me }, { playerOId: me }] };
  const byResult: Prisma.GameWhereInput | undefined =
    result === "draw"
      ? { winner: "draw" }
      : result === "win"
        ? { OR: [{ playerXId: me, winner: "X" }, { playerOId: me, winner: "O" }] }
        : result === "loss"
          ? { OR: [{ playerXId: me, winner: "O" }, { playerOId: me, winner: "X" }] }
          : undefined;
  const where: Prisma.GameWhereInput = {
    status: "finished",
    AND: [mine, ...(byResult ? [byResult] : [])],
    ...(mode ? { mode } : {}),
    ...(difficulty ? { aiDifficulty: difficulty } : {}),
  };

  const [total, rows] = await Promise.all([
    prisma.game.count({ where }),
    prisma.game.findMany({
      where,
      include: { playerX: { select: personCardSelect }, playerO: { select: personCardSelect } },
      orderBy: [{ finishedAt: { sort: "desc", nulls: "last" } }, { updatedAt: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ]);

  res.json({
    ok: true,
    total,
    page,
    pageSize,
    pages: Math.max(1, Math.ceil(total / pageSize)),
    games: rows.map((g) => historyItem(g as GameWithPlayers, me)),
  });
});

async function ownerCard(me: string): Promise<Card | null> {
  const u = await prisma.user.findUnique({ where: { id: me }, select: personCardSelect });
  return u ? personCard(u) : null;
}

/** POST /v1/tictactoe/games/:id/share — publish one finished game as a result card (reused if already shared). */
router.post("/games/:id/share", requireAuth, shareLimit, async (req: AuthedRequest, res) => {
  const me = req.auth!.user.id;
  const id = String(req.params.id);
  const game = await prisma.game.findFirst({
    where: { id, OR: [{ playerXId: me }, { playerOId: me }] },
    include: { playerX: { select: personCardSelect }, playerO: { select: personCardSelect } },
  });
  if (!game) {
    res.status(404).json({ ok: false, error: "Game not found." });
    return;
  }
  if (game.status !== "finished") {
    res.status(400).json({ ok: false, error: "Finish the game before sharing it." });
    return;
  }
  const existing = await prisma.tttShare.findFirst({
    where: { userId: me, gameId: id, kind: "game" },
    select: { id: true, data: true },
  });
  if (existing) {
    res.json({ ok: true, share: { id: existing.id, data: existing.data } });
    return;
  }
  const record = await computeRecord(me);
  const data = {
    game: historyItem(game as GameWithPlayers, me),
    owner: await ownerCard(me),
    overall: record.overall,
  };
  const share = await prisma.tttShare.create({
    data: { userId: me, kind: "game", gameId: id, data: data as unknown as Prisma.InputJsonValue },
    select: { id: true },
  });
  res.status(201).json({ ok: true, share: { id: share.id, data } });
});

/** POST /v1/tictactoe/stats/share — publish a snapshot of my record. */
router.post("/stats/share", requireAuth, shareLimit, async (req: AuthedRequest, res) => {
  const me = req.auth!.user.id;
  const record = await computeRecord(me);
  if (record.overall.played === 0) {
    res.status(400).json({ ok: false, error: "Finish a game first — there's nothing to share yet." });
    return;
  }
  const data = { record, owner: await ownerCard(me) };
  const share = await prisma.tttShare.create({
    data: { userId: me, kind: "record", data: data as unknown as Prisma.InputJsonValue },
    select: { id: true },
  });
  res.status(201).json({ ok: true, share: { id: share.id, data } });
});

function summarizeShare(kind: string, raw: unknown): string {
  if (!raw || typeof raw !== "object") return kind === "record" ? "Player record" : "Match result";
  const obj = raw as Record<string, unknown>;
  if (kind === "record") {
    const rec = obj.record as { overall?: { played?: number; wins?: number } } | undefined;
    const played = rec?.overall?.played;
    const wins = rec?.overall?.wins;
    if (typeof played === "number" && typeof wins === "number") {
      return `Player record · ${wins}W in ${played} ${played === 1 ? "game" : "games"}`;
    }
    return "Player record";
  }
  const g = obj.game as {
    result?: string;
    mode?: string;
    aiDifficulty?: string | null;
    opponent?: { kind?: string; user?: { name?: string | null; username?: string | null } | null };
  } | undefined;
  if (!g) return "Match result";
  const outcome = g.result === "win" ? "Won" : g.result === "loss" ? "Lost" : "Draw";
  if (g.opponent?.kind === "human") {
    const who = g.opponent.user?.name || (g.opponent.user?.username ? `@${g.opponent.user.username}` : "opponent");
    return `${outcome} vs ${who}`;
  }
  if (g.mode === "ai_channel") return `${outcome} vs channel AI`;
  const lvl = g.aiDifficulty ? ` (${g.aiDifficulty})` : "";
  return `${outcome} vs AI${lvl}`;
}

/** GET /v1/tictactoe/shares — my shared cards. */
router.get("/shares", requireAuth, async (req: AuthedRequest, res) => {
  const rows = await prisma.tttShare.findMany({
    where: { userId: req.auth!.user.id },
    orderBy: { createdAt: "desc" },
    take: 50,
    select: { id: true, kind: true, gameId: true, data: true, views: true, createdAt: true },
  });
  res.json({
    ok: true,
    shares: rows.map((r) => ({
      id: r.id,
      kind: r.kind,
      gameId: r.gameId,
      summary: summarizeShare(r.kind, r.data),
      views: r.views,
      createdAt: r.createdAt,
    })),
  });
});

/** GET /v1/tictactoe/shares/:shareId[?preview=1] — public (no login): the frozen card for share pages / social posts. */
router.get("/shares/:shareId", async (req, res) => {
  const share = await prisma.tttShare.findUnique({
    where: { id: String(req.params.shareId) },
    select: {
      id: true,
      kind: true,
      data: true,
      views: true,
      createdAt: true,
      user: { select: { disabledAt: true } },
    },
  });
  if (!share || share.user.disabledAt) {
    res.status(404).json({ ok: false, error: "This card was removed or never existed." });
    return;
  }
  // Link-preview image renders pass ?preview=1 so they don't count as views.
  const counted = req.query.preview !== "1";
  if (counted) {
    void prisma.tttShare
      .update({ where: { id: share.id }, data: { views: { increment: 1 } } })
      .catch(() => {});
  }
  res.json({
    ok: true,
    share: {
      id: share.id,
      kind: share.kind,
      data: share.data,
      views: share.views + (counted ? 1 : 0),
      createdAt: share.createdAt,
    },
  });
});

/** DELETE /v1/tictactoe/shares/:shareId — unpublish my card. */
router.delete("/shares/:shareId", requireAuth, async (req: AuthedRequest, res) => {
  const { count } = await prisma.tttShare.deleteMany({
    where: { id: String(req.params.shareId), userId: req.auth!.user.id },
  });
  if (!count) {
    res.status(404).json({ ok: false, error: "Share not found." });
    return;
  }
  res.json({ ok: true });
});

export default router;
