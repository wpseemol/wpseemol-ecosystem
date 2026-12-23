import { randomBytes } from "node:crypto";
import type { Game, User } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";
import { prisma } from "@/db";
import { sendInviteEmail } from "@/lib/mail";
import { personCard } from "@/lib/public-card";
import { cleanText, idSchema, rejectBadId } from "@/lib/validation";
import {
  applyMove,
  parseBoard,
  pickAiMove,
  serializeBoard,
  type AiDifficulty,
  type Mark,
} from "@/lib/ttt-engine";
import { requireAppLevel } from "@/middleware/app-level";
import { requireAuth, type AuthedRequest } from "@/middleware/auth";
import { rateLimit } from "@/middleware/rate-limit";
import friendLinksRouter from "@/routes/v1/tictactoe-friend-links";
import historyRouter from "@/routes/v1/tictactoe-history";
import peopleRouter, { notify } from "@/routes/v1/tictactoe-people";

const tttRouter: Router = Router();
tttRouter.use(requireAppLevel("tictactoe"));
tttRouter.param("id", rejectBadId);
tttRouter.param("token", (_req, res, next, value) => {
  if (typeof value === "string" && /^[a-f0-9]{48}$/.test(value)) next();
  else res.status(404).json({ ok: false, error: "Invite expired or missing." });
});

const searchLimit = rateLimit({ name: "ttt-search", windowMs: 60_000, max: 40 });
const requestLimit = rateLimit({ name: "ttt-requests", windowMs: 10 * 60_000, max: 40 });
const inviteLimit = rateLimit({ name: "ttt-invites", windowMs: 60 * 60_000, max: 10 });
const gameLimit = rateLimit({ name: "ttt-games", windowMs: 10 * 60_000, max: 120 });
const moveLimit = rateLimit({ name: "ttt-moves", windowMs: 10 * 60_000, max: 300 });

function tttSiteBase(): string {
  return (
    process.env.FRONTEND_TICTACTOE_URL?.trim() || "http://localhost:3002"
  ).replace(/\/+$/, "");
}

function briefUser(u: User | null | undefined) {
  return u ? personCard(u) : null;
}

function parseMoveHistory(raw: string | null | undefined): number[] {
  try {
    const parsed = JSON.parse(raw || "[]") as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (n): n is number => typeof n === "number" && n >= 0 && n <= 8,
    );
  } catch {
    return [];
  }
}

function serializeMoveHistory(history: number[]): string {
  return JSON.stringify(history);
}

export function publicGame(
  game: Game & {
    playerX?: User | null;
    playerO?: User | null;
  },
) {
  const moveHistory = parseMoveHistory(game.moveHistory);
  return {
    id: game.id,
    mode: game.mode,
    status: game.status,
    board: parseBoard(game.board),
    turn: game.turn,
    winner: game.winner,
    aiPlaysAs: game.aiPlaysAs,
    aiDifficulty: game.aiDifficulty ?? null,
    moveHistory,
    canUndo: game.mode === "ai" && game.status === "active" && moveHistory.length > 0,
    playerX: briefUser(game.playerX),
    playerO: briefUser(game.playerO),
    updatedAt: game.updatedAt,
    createdAt: game.createdAt,
    finishedAt: game.finishedAt,
  };
}

async function loadGame(id: string) {
  return prisma.game.findUnique({
    where: { id },
    include: { playerX: true, playerO: true },
  });
}

async function maybeAiMove(gameId: string) {
  const game = await loadGame(gameId);
  if (!game || game.status !== "active" || !game.aiPlaysAs) return game;
  if (game.turn !== game.aiPlaysAs) return game;

  const cells = parseBoard(game.board);
  const ai = game.aiPlaysAs as Mark;
  const difficulty = (game.aiDifficulty ?? "hard") as AiDifficulty;
  const index = pickAiMove(cells, ai, difficulty);
  if (index < 0) return game;
  const result = applyMove(cells, index, ai);
  if ("error" in result) return game;

  const winner = result.winner;
  const history = parseMoveHistory(game.moveHistory);
  history.push(index);

  await prisma.game.updateMany({
    where: {
      id: gameId,
      status: "active",
      turn: ai,
      aiPlaysAs: ai,
      board: game.board,
    },
    data: {
      board: serializeBoard(result.cells),
      turn: winner ? game.turn : ai === "X" ? "O" : "X",
      status: winner ? "finished" : "active",
      winner: winner === "draw" ? "draw" : winner,
      ...(winner ? { finishedAt: new Date() } : {}),
      moveHistory: serializeMoveHistory(history),
    },
  });
  return loadGame(gameId);
}

function areFriends(a: string, b: string) {
  return prisma.friendship.findFirst({
    where: {
      status: "accepted",
      OR: [
        { fromUserId: a, toUserId: b },
        { fromUserId: b, toUserId: a },
      ],
    },
  });
}

/** GET /v1/tictactoe/users/search?q= — players by name / username, or an exact email. */
tttRouter.get("/users/search", requireAuth, searchLimit, async (req: AuthedRequest, res) => {
  const q = cleanText(typeof req.query.q === "string" ? req.query.q : "")
    .replace(/^@/, "")
    .slice(0, 80);
  if (q.length < 2) {
    res.status(400).json({
      ok: false,
      error: "Type at least 2 characters to search.",
    });
    return;
  }

  const me = req.auth!.user.id;
  const users = await prisma.user.findMany({
    where: {
      id: { not: me },
      disabledAt: null,
      OR: [
        ...(q.includes("@") ? [{ email: q.toLowerCase() }] : []),
        { username: { contains: q, mode: "insensitive" } },
        { name: { contains: q, mode: "insensitive" } },
        { firstName: { contains: q, mode: "insensitive" } },
        { lastName: { contains: q, mode: "insensitive" } },
      ],
    },
    orderBy: [{ username: "asc" }, { name: "asc" }],
    take: 24,
  });

  const ids = users.map((u) => u.id);
  const links =
    ids.length === 0
      ? []
      : await prisma.friendship.findMany({
          where: {
            OR: [
              { fromUserId: me, toUserId: { in: ids } },
              { fromUserId: { in: ids }, toUserId: me },
            ],
          },
        });

  const byOther = new Map(
    links.map((r) => {
      const otherId = r.fromUserId === me ? r.toUserId : r.fromUserId;
      return [
        otherId,
        {
          id: r.id,
          status: r.status,
          direction: r.fromUserId === me ? "outgoing" : "incoming",
        },
      ] as const;
    }),
  );

  res.json({
    ok: true,
    users: users.map((u) => ({
      user: personCard(u),
      friendship: byOther.get(u.id) || null,
    })),
  });
});

/** GET /v1/tictactoe/friends */
tttRouter.get("/friends", requireAuth, async (req: AuthedRequest, res) => {
  const me = req.auth!.user.id;
  const rows = await prisma.friendship.findMany({
    where: {
      OR: [{ fromUserId: me }, { toUserId: me }],
    },
    include: { fromUser: true, toUser: true },
    orderBy: { updatedAt: "desc" },
  });

  res.json({
    ok: true,
    friends: rows.map((r) => {
      const other = r.fromUserId === me ? r.toUser : r.fromUser;
      return {
        id: r.id,
        status: r.status,
        direction: r.fromUserId === me ? "outgoing" : "incoming",
        user: personCard(other),
        createdAt: r.createdAt,
      };
    }),
  });
});

/** POST /v1/tictactoe/friends — { email | userId } */
tttRouter.post("/friends", requireAuth, requestLimit, async (req: AuthedRequest, res) => {
  const body = z
    .object({
      email: z.string().trim().email().max(200).optional(),
      userId: idSchema.optional(),
    })
    .safeParse(req.body);
  if (!body.success || (!body.data.email && !body.data.userId)) {
    res.status(400).json({ ok: false, error: "Provide email or userId." });
    return;
  }

  const me = req.auth!.user.id;
  const target = body.data.userId
    ? await prisma.user.findUnique({ where: { id: body.data.userId } })
    : await prisma.user.findUnique({
        where: { email: body.data.email!.toLowerCase() },
      });

  if (!target) {
    res.status(404).json({ ok: false, error: "User not found." });
    return;
  }
  if (target.id === me) {
    res.status(400).json({ ok: false, error: "Cannot friend yourself." });
    return;
  }

  if (target.disabledAt) {
    res.status(404).json({ ok: false, error: "User not found." });
    return;
  }

  const existing = await prisma.friendship.findFirst({
    where: {
      OR: [
        { fromUserId: me, toUserId: target.id },
        { fromUserId: target.id, toUserId: me },
      ],
    },
  });

  if (existing) {
    const incoming = existing.toUserId === me;
    // They already asked you: sending yours accepts theirs.
    if (existing.status === "pending" && incoming) {
      const friendship = await prisma.friendship.update({
        where: { id: existing.id },
        data: { status: "accepted" },
      });
      await prisma.notification.updateMany({
        where: { userId: me, friendshipId: existing.id, readAt: null },
        data: { readAt: new Date() },
      });
      await notify({ userId: target.id, actorId: me, type: "friend_accepted", friendshipId: existing.id });
      res.json({ ok: true, friendship, accepted: true });
      return;
    }
    // Declined: you may ask again — they declined you a week ago or more, or you declined them.
    const weekAgo = Date.now() - 7 * 24 * 3600 * 1000;
    if (existing.status === "declined" && (incoming || existing.updatedAt.getTime() < weekAgo)) {
      const friendship = await prisma.friendship.update({
        where: { id: existing.id },
        data: { fromUserId: me, toUserId: target.id, status: "pending" },
      });
      await notify({ userId: target.id, actorId: me, type: "friend_request", friendshipId: friendship.id });
      res.status(201).json({ ok: true, friendship });
      return;
    }
    res.json({
      ok: true,
      friendship: existing,
      already: true,
      ...(existing.status === "declined" ? { cooldown: true } : {}),
    });
    return;
  }

  const friendship = await prisma.friendship.create({
    data: { fromUserId: me, toUserId: target.id, status: "pending" },
  });
  await notify({ userId: target.id, actorId: me, type: "friend_request", friendshipId: friendship.id });
  res.status(201).json({ ok: true, friendship });
});

/** POST /v1/tictactoe/friends/:id/accept|decline */
tttRouter.post(
  "/friends/:id/accept",
  requireAuth,
  async (req: AuthedRequest, res) => {
    const me = req.auth!.user.id;
    const row = await prisma.friendship.findUnique({
      where: { id: String(req.params.id) },
    });
    if (!row || row.toUserId !== me || row.status !== "pending") {
      res.status(404).json({ ok: false, error: "Request not found." });
      return;
    }
    const friendship = await prisma.friendship.update({
      where: { id: row.id },
      data: { status: "accepted" },
    });
    await prisma.notification.updateMany({
      where: { userId: me, friendshipId: row.id, readAt: null },
      data: { readAt: new Date() },
    });
    await notify({ userId: row.fromUserId, actorId: me, type: "friend_accepted", friendshipId: row.id });
    res.json({ ok: true, friendship });
  },
);

tttRouter.post(
  "/friends/:id/decline",
  requireAuth,
  async (req: AuthedRequest, res) => {
    const me = req.auth!.user.id;
    const row = await prisma.friendship.findUnique({
      where: { id: String(req.params.id) },
    });
    if (!row || row.toUserId !== me || row.status !== "pending") {
      res.status(404).json({ ok: false, error: "Request not found." });
      return;
    }
    const friendship = await prisma.friendship.update({
      where: { id: row.id },
      data: { status: "declined" },
    });
    await prisma.notification.updateMany({
      where: { userId: me, friendshipId: row.id, readAt: null },
      data: { readAt: new Date() },
    });
    res.json({ ok: true, friendship });
  },
);

/** DELETE /v1/tictactoe/friends/:id — cancel your pending request, or unfriend. */
tttRouter.delete("/friends/:id", requireAuth, async (req: AuthedRequest, res) => {
  const me = req.auth!.user.id;
  const row = await prisma.friendship.findFirst({
    where: {
      id: String(req.params.id),
      OR: [
        { fromUserId: me, status: "pending" },
        { status: "accepted", OR: [{ fromUserId: me }, { toUserId: me }] },
      ],
    },
  });
  if (!row) {
    res.status(404).json({ ok: false, error: "Friendship not found." });
    return;
  }
  await prisma.$transaction([
    prisma.notification.deleteMany({ where: { friendshipId: row.id } }),
    prisma.friendship.delete({ where: { id: row.id } }),
  ]);
  res.json({ ok: true });
});

/** GET /v1/tictactoe/play-requests */
tttRouter.get("/play-requests", requireAuth, async (req: AuthedRequest, res) => {
  const me = req.auth!.user.id;
  const rows = await prisma.playRequest.findMany({
    where: {
      status: "pending",
      OR: [{ fromUserId: me }, { toUserId: me }],
    },
    include: { fromUser: true, toUser: true },
    orderBy: { createdAt: "desc" },
  });
  res.json({
    ok: true,
    requests: rows.map((r) => ({
      id: r.id,
      status: r.status,
      direction: r.fromUserId === me ? "outgoing" : "incoming",
      from: personCard(r.fromUser),
      to: personCard(r.toUser),
      gameId: r.gameId,
      createdAt: r.createdAt,
    })),
  });
});

/** POST /v1/tictactoe/play-requests — { userId } */
tttRouter.post(
  "/play-requests",
  requireAuth,
  requestLimit,
  async (req: AuthedRequest, res) => {
    const body = z.object({ userId: idSchema }).strict().safeParse(req.body);
    if (!body.success) {
      res.status(400).json({ ok: false, error: "userId required." });
      return;
    }
    const me = req.auth!.user.id;
    const toUserId = body.data.userId;
    if (toUserId === me) {
      res.status(400).json({ ok: false, error: "Cannot challenge yourself." });
      return;
    }
    const target = await prisma.user.findFirst({
      where: { id: toUserId, disabledAt: null },
      select: { id: true },
    });
    if (!target) {
      res.status(404).json({ ok: false, error: "User not found." });
      return;
    }
    const friend = await areFriends(me, toUserId);
    if (!friend) {
      res.status(403).json({
        ok: false,
        error: "You can only challenge accepted friends.",
      });
      return;
    }

    const existing = await prisma.playRequest.findFirst({
      where: {
        status: "pending",
        OR: [
          { fromUserId: me, toUserId },
          { fromUserId: toUserId, toUserId: me },
        ],
      },
      include: { fromUser: true, toUser: true },
      orderBy: { createdAt: "desc" },
    });

    if (existing) {
      // Mutual challenge: they already challenged me — accept & start the game immediately.
      if (existing.fromUserId === toUserId) {
        const claimed = await prisma.playRequest.updateMany({
          where: { id: existing.id, status: "pending" },
          data: { status: "accepted" },
        });
        if (claimed.count === 1) {
          const game = await prisma.game.create({
            data: {
              mode: "pvp",
              status: "active",
              playerX: { connect: { id: toUserId } },
              playerO: { connect: { id: me } },
              turn: "X",
              board: ",,,,,,,,",
            },
            include: { playerX: true, playerO: true },
          });
          await Promise.all([
            prisma.playRequest.update({ where: { id: existing.id }, data: { gameId: game.id } }),
            prisma.notification.updateMany({
              where: { userId: me, actorId: toUserId, type: "play_request", readAt: null },
              data: { readAt: new Date() },
            }),
          ]);
          await notify({ userId: toUserId, actorId: me, type: "play_accepted", gameId: game.id });
          res.json({ ok: true, matched: true, game: publicGame(game) });
          return;
        }
      } else {
        res.json({
          ok: true,
          already: true,
          request: {
            id: existing.id,
            status: existing.status,
            direction: "outgoing",
            from: personCard(existing.fromUser),
            to: personCard(existing.toUser),
            gameId: existing.gameId,
            createdAt: existing.createdAt,
          },
        });
        return;
      }
    }

    const play = await prisma.playRequest.create({
      data: { fromUserId: me, toUserId, status: "pending" },
      include: { fromUser: true, toUser: true },
    });
    await notify({ userId: toUserId, actorId: me, type: "play_request", requestId: play.id });
    res.status(201).json({
      ok: true,
      request: {
        id: play.id,
        status: play.status,
        direction: "outgoing",
        from: personCard(play.fromUser),
        to: personCard(play.toUser),
        gameId: play.gameId,
        createdAt: play.createdAt,
      },
    });
  },
);

tttRouter.post(
  "/play-requests/:id/accept",
  requireAuth,
  async (req: AuthedRequest, res) => {
    const me = req.auth!.user.id;
    const row = await prisma.playRequest.findUnique({
      where: { id: String(req.params.id) },
    });
    if (!row || row.toUserId !== me) {
      res.status(404).json({ ok: false, error: "Play request not found." });
      return;
    }
    if (row.status === "accepted" && row.gameId) {
      const existingGame = await loadGame(row.gameId);
      if (existingGame) {
        res.json({ ok: true, game: publicGame(existingGame), already: true });
        return;
      }
    }
    if (row.status !== "pending") {
      res.status(404).json({ ok: false, error: "Play request not found." });
      return;
    }

    const claimed = await prisma.playRequest.updateMany({
      where: { id: row.id, toUserId: me, status: "pending" },
      data: { status: "accepted" },
    });
    if (claimed.count === 0) {
      const again = await prisma.playRequest.findUnique({ where: { id: row.id } });
      if (again?.gameId) {
        const existingGame = await loadGame(again.gameId);
        if (existingGame) {
          res.json({ ok: true, game: publicGame(existingGame), already: true });
          return;
        }
      }
      res.status(409).json({ ok: false, error: "Play request is no longer pending." });
      return;
    }

    const game = await prisma.game.create({
      data: {
        mode: "pvp",
        status: "active",
        playerX: { connect: { id: row.fromUserId } },
        playerO: { connect: { id: me } },
        turn: "X",
        board: ",,,,,,,,",
      },
      include: { playerX: true, playerO: true },
    });

    await Promise.all([
      prisma.playRequest.update({
        where: { id: row.id },
        data: { gameId: game.id },
      }),
      prisma.notification.updateMany({
        where: { userId: me, actorId: row.fromUserId, type: "play_request", readAt: null },
        data: { readAt: new Date() },
      }),
    ]);
    await notify({ userId: row.fromUserId, actorId: me, type: "play_accepted", gameId: game.id });

    res.json({ ok: true, game: publicGame(game) });
  },
);

tttRouter.post(
  "/play-requests/:id/decline",
  requireAuth,
  async (req: AuthedRequest, res) => {
    const me = req.auth!.user.id;
    const row = await prisma.playRequest.findUnique({
      where: { id: String(req.params.id) },
    });
    if (!row || row.toUserId !== me || row.status !== "pending") {
      res.status(404).json({ ok: false, error: "Play request not found." });
      return;
    }
    await Promise.all([
      prisma.playRequest.update({
        where: { id: row.id },
        data: { status: "declined" },
      }),
      prisma.notification.updateMany({
        where: { userId: me, actorId: row.fromUserId, type: "play_request", readAt: null },
        data: { readAt: new Date() },
      }),
    ]);
    res.json({ ok: true });
  },
);

/** DELETE /v1/tictactoe/play-requests/:id — cancel your outgoing pending challenge. */
tttRouter.delete(
  "/play-requests/:id",
  requireAuth,
  async (req: AuthedRequest, res) => {
    const me = req.auth!.user.id;
    const row = await prisma.playRequest.findUnique({
      where: { id: String(req.params.id) },
    });
    if (!row || row.fromUserId !== me || row.status !== "pending") {
      res.status(404).json({ ok: false, error: "Play request not found." });
      return;
    }
    await Promise.all([
      prisma.playRequest.update({
        where: { id: row.id },
        data: { status: "cancelled" },
      }),
      prisma.notification.deleteMany({
        where: { userId: row.toUserId, actorId: me, type: "play_request", readAt: null },
      }),
    ]);
    res.json({ ok: true });
  },
);

/** POST /v1/tictactoe/invites — email invite for non-users */
tttRouter.post("/invites", requireAuth, inviteLimit, async (req: AuthedRequest, res) => {
  const body = z
    .object({ email: z.string().trim().email().max(200) })
    .safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ ok: false, error: "Valid email required." });
    return;
  }

  const email = body.data.email.toLowerCase();
  const me = req.auth!.user;
  if (email === me.email.toLowerCase()) {
    res.status(400).json({ ok: false, error: "Cannot invite yourself." });
    return;
  }

  const existingUser = await prisma.user.findUnique({ where: { email } });
  if (existingUser) {
    res.status(409).json({
      ok: false,
      error: "User already registered — send a friend or play request instead.",
      userId: existingUser.id,
    });
    return;
  }

  const token = randomBytes(24).toString("hex");
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  const game = await prisma.game.create({
    data: {
      mode: "pvp",
      status: "waiting",
      playerX: { connect: { id: me.id } },
      board: ",,,,,,,,",
      turn: "X",
    },
  });

  const invite = await prisma.gameInvite.create({
    data: {
      email,
      token,
      fromUserId: me.id,
      gameId: game.id,
      expiresAt,
    },
  });

  const inviteUrl = `${tttSiteBase()}/invite/${token}`;
  const mailed = await sendInviteEmail({
    to: email,
    fromName: me.name || me.email,
    inviteUrl,
  });

  res.status(201).json({
    ok: true,
    invite: {
      id: invite.id,
      email,
      expiresAt,
      gameId: game.id,
      inviteUrl: mailed.logged ? inviteUrl : undefined,
    },
  });
});

/** GET /v1/tictactoe/invites/:token — public peek */
tttRouter.get("/invites/:token", async (req, res) => {
  const invite = await prisma.gameInvite.findUnique({
    where: { token: String(req.params.token) },
    include: { fromUser: true, game: true },
  });
  if (!invite || invite.expiresAt < new Date()) {
    res.status(404).json({ ok: false, error: "Invite expired or missing." });
    return;
  }
  res.json({
    ok: true,
    invite: {
      email: invite.email,
      from: personCard(invite.fromUser),
      gameId: invite.gameId,
      acceptedAt: invite.acceptedAt,
      expiresAt: invite.expiresAt,
    },
  });
});

/** POST /v1/tictactoe/invites/:token/accept — after login */
tttRouter.post(
  "/invites/:token/accept",
  requireAuth,
  async (req: AuthedRequest, res) => {
    const me = req.auth!.user;
    const invite = await prisma.gameInvite.findUnique({
      where: { token: String(req.params.token) },
    });
    if (!invite || invite.expiresAt < new Date()) {
      res.status(404).json({ ok: false, error: "Invite expired or missing." });
      return;
    }
    if (me.email.toLowerCase() !== invite.email.toLowerCase()) {
      res.status(403).json({
        ok: false,
        error: "Sign in with the invited Gmail address.",
      });
      return;
    }
    if (invite.acceptedAt) {
      const existingGame = invite.gameId ? await loadGame(invite.gameId) : null;
      if (!existingGame) {
        res.status(410).json({ ok: false, error: "Invited game is no longer available." });
        return;
      }
      res.json({ ok: true, gameId: existingGame.id, game: publicGame(existingGame), already: true });
      return;
    }

    const gameId = invite.gameId;
    if (!gameId) {
      res.status(400).json({ ok: false, error: "Invite has no game." });
      return;
    }

    const claimed = await prisma.gameInvite.updateMany({
      where: { id: invite.id, acceptedAt: null },
      data: { acceptedAt: new Date() },
    });
    if (claimed.count === 0) {
      const existingGame = await loadGame(gameId);
      if (!existingGame) {
        res.status(410).json({ ok: false, error: "Invited game is no longer available." });
        return;
      }
      res.json({ ok: true, gameId: existingGame.id, game: publicGame(existingGame), already: true });
      return;
    }

    const targetGame = await loadGame(gameId);
    if (!targetGame) {
      res.status(410).json({ ok: false, error: "Invited game is no longer available." });
      return;
    }

    const game = await prisma.game.update({
      where: { id: gameId },
      data: {
        playerOId: me.id,
        status: targetGame.status === "waiting" ? "active" : targetGame.status,
      },
      include: { playerX: true, playerO: true },
    });

    // Auto-friend both sides safely (handles any existing pending/declined link without P2002)
    if (invite.fromUserId !== me.id) {
      const existingLink = await prisma.friendship.findFirst({
        where: {
          OR: [
            { fromUserId: invite.fromUserId, toUserId: me.id },
            { fromUserId: me.id, toUserId: invite.fromUserId },
          ],
        },
      });
      if (!existingLink) {
        const created = await prisma.friendship.create({
          data: {
            fromUserId: invite.fromUserId,
            toUserId: me.id,
            status: "accepted",
          },
        });
        await notify({
          userId: invite.fromUserId,
          actorId: me.id,
          type: "friend_accepted",
          friendshipId: created.id,
        });
      } else if (existingLink.status !== "accepted") {
        await prisma.friendship.update({
          where: { id: existingLink.id },
          data: { status: "accepted" },
        });
        await prisma.notification.updateMany({
          where: { userId: me.id, friendshipId: existingLink.id, readAt: null },
          data: { readAt: new Date() },
        });
        await notify({
          userId: invite.fromUserId,
          actorId: me.id,
          type: "friend_accepted",
          friendshipId: existingLink.id,
        });
      }
      await notify({ userId: invite.fromUserId, actorId: me.id, type: "play_accepted", gameId: game.id });
    }

    res.json({ ok: true, gameId: game.id, game: publicGame(game) });
  },
);

/** POST /v1/tictactoe/games — { mode: ai | ai_channel, difficulty?: easy|medium|hard } */
tttRouter.post("/games", requireAuth, gameLimit, async (req: AuthedRequest, res) => {
  const body = z
    .object({
      mode: z.enum(["ai", "ai_channel"]),
      difficulty: z.enum(["easy", "medium", "hard"]).optional(),
    })
    .strict()
    .safeParse(req.body);
  if (!body.success) {
    res.status(400).json({
      ok: false,
      error: "mode must be ai or ai_channel; difficulty easy|medium|hard.",
    });
    return;
  }

  const me = req.auth!.user.id;
  const mode = body.data.mode;
  const difficulty =
    mode === "ai" ? (body.data.difficulty ?? "medium") : null;

  if (mode === "ai_channel") {
    const freshSince = new Date(Date.now() - 10 * 60_000);
    const candidates = await prisma.game.findMany({
      where: {
        mode: "ai_channel",
        status: { in: ["waiting", "active"] },
        updatedAt: { gte: freshSince },
        OR: [{ playerXId: null }, { playerOId: null }],
        AND: [
          { OR: [{ playerXId: null }, { playerXId: { not: me } }] },
          { OR: [{ playerOId: null }, { playerOId: { not: me } }] },
        ],
      },
      orderBy: { createdAt: "asc" },
      take: 10,
    });
    const open = candidates.find((c) => parseMoveHistory(c.moveHistory).length <= 4);
    if (open) {
      const asO = !open.playerOId;
      const claimed = await prisma.game.updateMany({
        where: {
          id: open.id,
          status: { in: ["waiting", "active"] },
          ...(asO ? { playerOId: null } : { playerXId: null }),
        },
        data: {
          ...(asO ? { playerOId: me } : { playerXId: me }),
          // Clear aiPlaysAs so the human who just joined plays their own seat.
          aiPlaysAs: null,
          status: "active",
        },
      });
      if (claimed.count === 1) {
        const joined = await loadGame(open.id);
        if (joined) {
          res.json({ ok: true, joined: true, game: publicGame(joined) });
          return;
        }
      }
    }
  }

  try {
    const game = await prisma.game.create({
      data: {
        mode,
        status: "active",
        playerX: { connect: { id: me } },
        aiPlaysAs: "O",
        aiDifficulty: difficulty,
        board: ",,,,,,,,",
        turn: "X",
        moveHistory: "[]",
      },
      include: { playerX: true, playerO: true },
    });

    res.status(201).json({ ok: true, game: publicGame(game) });
  } catch (err) {
    console.error("[tictactoe/games POST]", err);
    res.status(500).json({
      ok: false,
      error: "Could not start game. Try again in a moment.",
    });
  }
});

/** GET /v1/tictactoe/games/:id */
tttRouter.get("/games/:id", requireAuth, async (req: AuthedRequest, res) => {
  const game = await loadGame(String(req.params.id));
  if (!game) {
    res.status(404).json({ ok: false, error: "Game not found." });
    return;
  }
  const me = req.auth!.user.id;
  const allowed =
    game.playerXId === me ||
    game.playerOId === me ||
    game.mode === "ai_channel";
  if (!allowed) {
    res.status(403).json({ ok: false, error: "Forbidden." });
    return;
  }
  const refreshed = (await maybeAiMove(game.id)) || game;
  res.json({ ok: true, game: publicGame(refreshed) });
});

/** POST /v1/tictactoe/games/:id/move — { index: 0..8 } */
tttRouter.post(
  "/games/:id/move",
  requireAuth,
  moveLimit,
  async (req: AuthedRequest, res) => {
    const body = z
      .object({ index: z.number().int().min(0).max(8) })
      .strict()
      .safeParse(req.body);
    if (!body.success) {
      res.status(400).json({ ok: false, error: "index 0–8 required." });
      return;
    }

    const me = req.auth!.user.id;
    let game = await loadGame(String(req.params.id));
    if (!game) {
      res.status(404).json({ ok: false, error: "Game not found." });
      return;
    }
    if (game.status !== "active") {
      res.status(400).json({ ok: false, error: "Game not active." });
      return;
    }

    const mark: Mark | null =
      game.playerXId === me ? "X" : game.playerOId === me ? "O" : null;
    if (!mark) {
      res.status(403).json({ ok: false, error: "Not your game." });
      return;
    }
    if (game.aiPlaysAs === mark) {
      res.status(400).json({ ok: false, error: "AI plays that side." });
      return;
    }
    if (game.turn !== mark) {
      res.status(400).json({ ok: false, error: "Not your turn." });
      return;
    }

    const cells = parseBoard(game.board);
    const result = applyMove(cells, body.data.index, mark);
    if ("error" in result) {
      res.status(400).json({ ok: false, error: result.error });
      return;
    }

    const winner = result.winner;
    const history = parseMoveHistory(game.moveHistory);
    history.push(body.data.index);

    const claimed = await prisma.game.updateMany({
      where: {
        id: game.id,
        status: "active",
        turn: mark,
        board: game.board,
      },
      data: {
        board: serializeBoard(result.cells),
        turn: winner ? mark : mark === "X" ? "O" : "X",
        status: winner ? "finished" : "active",
        winner: winner === "draw" ? "draw" : winner,
        ...(winner ? { finishedAt: new Date() } : {}),
        moveHistory: serializeMoveHistory(history),
      },
    });
    if (claimed.count === 0) {
      res.status(409).json({ ok: false, error: "Board changed — refresh and try again." });
      return;
    }

    game = await loadGame(game.id);
    if (!game) {
      res.status(404).json({ ok: false, error: "Game not found." });
      return;
    }

    if (!winner) {
      game = (await maybeAiMove(game.id)) || game;
    }

    res.json({ ok: true, game: publicGame(game) });
  },
);

/** POST /v1/tictactoe/games/:id/undo — AI mode only */
tttRouter.post(
  "/games/:id/undo",
  requireAuth,
  moveLimit,
  async (req: AuthedRequest, res) => {
    const me = req.auth!.user.id;
    let game = await loadGame(String(req.params.id));
    if (!game) {
      res.status(404).json({ ok: false, error: "Game not found." });
      return;
    }
    if (game.mode !== "ai") {
      res.status(400).json({ ok: false, error: "Undo is only for vs AI." });
      return;
    }
    if (game.playerXId !== me) {
      res.status(403).json({ ok: false, error: "Not your game." });
      return;
    }
    if (game.status === "finished") {
      res.status(400).json({ ok: false, error: "This game is over and saved to your record. Start a rematch instead." });
      return;
    }
    if (game.status !== "active") {
      res.status(400).json({ ok: false, error: "Nothing to undo." });
      return;
    }

    const history = parseMoveHistory(game.moveHistory);
    if (history.length === 0) {
      res.status(400).json({ ok: false, error: "No moves to undo." });
      return;
    }

    // Pop AI reply if present (even length after human+AI), then human move
    const cells = parseBoard(game.board);
    const pop = () => {
      const idx = history.pop();
      if (idx == null) return;
      cells[idx] = "";
    };

    if (history.length >= 2) {
      pop(); // AI
      pop(); // human
    } else {
      pop(); // lone human move
    }

    const claimed = await prisma.game.updateMany({
      where: {
        id: game.id,
        status: "active",
        board: game.board,
        moveHistory: game.moveHistory,
      },
      data: {
        board: serializeBoard(cells),
        turn: "X",
        status: "active",
        winner: null,
        moveHistory: serializeMoveHistory(history),
      },
    });
    if (claimed.count === 0) {
      res.status(409).json({ ok: false, error: "Board changed — refresh and try again." });
      return;
    }

    game = await loadGame(game.id);
    if (!game) {
      res.status(404).json({ ok: false, error: "Game not found." });
      return;
    }

    res.json({ ok: true, game: publicGame(game) });
  },
);

/** POST /v1/tictactoe/games/:id/resign — cancel an untouched/waiting table, or forfeit an active match */
tttRouter.post(
  "/games/:id/resign",
  requireAuth,
  moveLimit,
  async (req: AuthedRequest, res) => {
    const me = req.auth!.user.id;
    const game = await loadGame(String(req.params.id));
    if (!game) {
      res.status(404).json({ ok: false, error: "Game not found." });
      return;
    }
    const myMark: Mark | null =
      game.playerXId === me ? "X" : game.playerOId === me ? "O" : null;
    if (!myMark) {
      res.status(403).json({ ok: false, error: "Not your game." });
      return;
    }
    if (game.status === "finished" || game.status === "abandoned") {
      res.status(400).json({ ok: false, error: "Game is already over." });
      return;
    }

    const history = parseMoveHistory(game.moveHistory);
    const otherMark: Mark = myMark === "X" ? "O" : "X";
    const hasOpponent = Boolean(
      game.aiPlaysAs || (myMark === "X" ? game.playerOId : game.playerXId),
    );
    const forfeit = game.status === "active" && history.length > 0 && hasOpponent;

    const updated = await prisma.game.update({
      where: { id: game.id },
      data: forfeit
        ? {
            status: "finished",
            winner: otherMark,
            finishedAt: new Date(),
          }
        : {
            status: "abandoned",
            winner: null,
          },
      include: { playerX: true, playerO: true },
    });

    res.json({ ok: true, game: publicGame(updated) });
  },
);

/** GET /v1/tictactoe/games — my recent */
tttRouter.get("/games", requireAuth, async (req: AuthedRequest, res) => {
  const me = req.auth!.user.id;
  const rows = await prisma.game.findMany({
    where: {
      OR: [{ playerXId: me }, { playerOId: me }],
    },
    include: { playerX: true, playerO: true },
    orderBy: { updatedAt: "desc" },
    take: 20,
  });
  res.json({ ok: true, games: rows.map(publicGame) });
});

tttRouter.use(historyRouter);
tttRouter.use(friendLinksRouter);
// Last, so /users/search above wins over /users/:userId.
tttRouter.use(peopleRouter);

export default tttRouter;
