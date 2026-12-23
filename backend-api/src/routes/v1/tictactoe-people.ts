import { Router } from "express";
import { z } from "zod";
import { prisma } from "@/db";
import { personCard, personCardSelect, publicProfile } from "@/lib/public-card";
import { sendPush } from "@/lib/push";
import { idSchema, rejectBadId } from "@/lib/validation";
import { requireAuth, type AuthedRequest } from "@/middleware/auth";
import { rateLimit } from "@/middleware/rate-limit";

/**
 * People you may know, notifications and public profiles — mounted inside
 * the tictactoe router (`/v1/tictactoe/...`), so the app-level lock applies.
 */
const router: Router = Router();
router.param("userId", rejectBadId);
router.param("id", rejectBadId);

const dismissLimit = rateLimit({ name: "ttt-dismiss", windowMs: 10 * 60_000, max: 120 });
const profileLimit = rateLimit({ name: "ttt-profile", windowMs: 60_000, max: 60 });

/** Accepted friend ids of one user. */
export async function friendIds(userId: string): Promise<string[]> {
  const rows = await prisma.friendship.findMany({
    where: { status: "accepted", OR: [{ fromUserId: userId }, { toUserId: userId }] },
    select: { fromUserId: true, toUserId: true },
  });
  return rows.map((r) => (r.fromUserId === userId ? r.toUserId : r.fromUserId));
}

/** Create a notification + Web Push to the recipient's browsers; never fails the request that triggered it. */
export async function notify(
  input:
    | {
        userId: string;
        actorId: string;
        type: "friend_request" | "friend_accepted";
        friendshipId: string;
      }
    | {
        userId: string;
        actorId: string;
        type: "play_request" | "play_accepted";
        requestId?: string;
        gameId?: string;
      },
) {
  try {
    await prisma.notification.create({
      data: {
        userId: input.userId,
        actorId: input.actorId,
        type: input.type,
        friendshipId: "friendshipId" in input ? input.friendshipId : null,
        app: "tictactoe",
      },
    });
    const actor = await prisma.user.findUnique({ where: { id: input.actorId }, select: personCardSelect });
    const card = actor ? personCard(actor) : null;
    const who = card?.name || (card?.username ? `@${card.username}` : "Someone");

    let title = "Tic-Tac-Toe";
    let body = "";
    let url = "/play/online";
    let tag = `ttt-${input.type}-${input.actorId}`;
    if (input.type === "friend_request") {
      title = "New friend request";
      body = `${who} wants to be friends on Tic-Tac-Toe.`;
      url = "/friends";
      tag = `friend-${input.friendshipId}`;
    } else if (input.type === "friend_accepted") {
      title = "Friend request accepted";
      body = `${who} accepted your friend request — challenge them now.`;
      url = "/play/online";
      tag = `friend-${input.friendshipId}`;
    } else if (input.type === "play_request") {
      title = "Game challenge";
      body = `${who} challenged you to Tic-Tac-Toe.`;
      url = "/play/online";
      tag = `play-req-${input.requestId || input.actorId}`;
    } else if (input.type === "play_accepted") {
      title = "Your game is live";
      body = `${who} accepted your challenge — make your move.`;
      url = input.gameId ? `/game/${input.gameId}` : "/play/online";
      tag = `play-acc-${input.gameId || input.actorId}`;
    }

    // Push is fire-and-forget: a slow push service must not delay the API response.
    void sendPush(input.userId, "tictactoe", {
      title,
      body,
      url,
      tag,
      icon: card?.image ?? undefined,
    }).catch((err) => console.error("[notify/push]", err));
  } catch (err) {
    console.error("[notify]", err);
  }
}

type SuggestionRow = { cid: string; mutual: number; mutual_ids: string[] };

/** GET /v1/tictactoe/friends/suggestions?limit=24 — ranked by mutual friends, then newest players. */
router.get("/friends/suggestions", requireAuth, async (req: AuthedRequest, res) => {
  const me = req.auth!.user.id;
  const limitRaw = Number(req.query.limit);
  const limit = Number.isInteger(limitRaw) && limitRaw >= 1 && limitRaw <= 48 ? limitRaw : 24;

  try {
    const [links, dismissed] = await Promise.all([
      prisma.friendship.findMany({
        where: { OR: [{ fromUserId: me }, { toUserId: me }] },
        select: { fromUserId: true, toUserId: true, status: true },
      }),
      prisma.friendSuggestionDismissal.findMany({
        where: { userId: me },
        select: { dismissedUserId: true },
      }),
    ]);
    // Anyone already linked (friends, pending either way, or declined) is not a suggestion.
    const excluded = new Set<string>([me]);
    for (const l of links) excluded.add(l.fromUserId === me ? l.toUserId : l.fromUserId);
    for (const d of dismissed) excluded.add(d.dismissedUserId);

    const ranked = await prisma.$queryRaw<SuggestionRow[]>`
      WITH mine AS (
        SELECT CASE WHEN "fromUserId" = ${me} THEN "toUserId" ELSE "fromUserId" END AS fid
        FROM "Friendship"
        WHERE status = 'accepted' AND (${me} = "fromUserId" OR ${me} = "toUserId")
      ),
      fof AS (
        SELECT CASE WHEN f."fromUserId" = m.fid THEN f."toUserId" ELSE f."fromUserId" END AS cid, m.fid
        FROM "Friendship" f
        JOIN mine m ON m.fid = f."fromUserId" OR m.fid = f."toUserId"
        WHERE f.status = 'accepted'
      )
      SELECT cid, COUNT(DISTINCT fid)::int AS mutual, (array_agg(DISTINCT fid))[1:3] AS mutual_ids
      FROM fof
      WHERE cid <> ${me}
      GROUP BY cid
      ORDER BY mutual DESC
      LIMIT 300
    `;

    const picked = ranked.filter((r) => !excluded.has(r.cid)).slice(0, limit);
    // Not enough friends-of-friends yet: fill with recently active players.
    if (picked.length < limit) {
      const skip = [...excluded, ...picked.map((p) => p.cid)];
      const fill = await prisma.user.findMany({
        where: { id: { notIn: skip }, disabledAt: null },
        orderBy: { updatedAt: "desc" },
        take: limit - picked.length,
        select: { id: true },
      });
      picked.push(...fill.map((u) => ({ cid: u.id, mutual: 0, mutual_ids: [] })));
    }

    const ids = [...new Set(picked.flatMap((p) => [p.cid, ...p.mutual_ids]))];
    const users = await prisma.user.findMany({
      where: { id: { in: ids }, disabledAt: null },
      select: personCardSelect,
    });
    const byId = new Map(users.map((u) => [u.id, u]));

    res.json({
      ok: true,
      suggestions: picked
        .filter((p) => byId.has(p.cid))
        .map((p) => ({
          user: personCard(byId.get(p.cid)!),
          mutualCount: p.mutual,
          mutualPreview: p.mutual_ids
            .map((id) => byId.get(id))
            .filter((u): u is NonNullable<typeof u> => Boolean(u))
            .map(personCard),
        })),
    });
  } catch (err) {
    console.error("[ttt/suggestions]", err);
    res.status(500).json({ ok: false, error: "Could not load suggestions." });
  }
});

/** POST /v1/tictactoe/friends/suggestions/:userId/dismiss — "Remove" on a suggestion card. */
router.post(
  "/friends/suggestions/:userId/dismiss",
  requireAuth,
  dismissLimit,
  async (req: AuthedRequest, res) => {
    const me = req.auth!.user.id;
    const other = String(req.params.userId);
    if (other === me) {
      res.status(400).json({ ok: false, error: "That's you." });
      return;
    }
    const exists = await prisma.user.findUnique({ where: { id: other }, select: { id: true } });
    if (!exists) {
      res.status(404).json({ ok: false, error: "User not found." });
      return;
    }
    await prisma.friendSuggestionDismissal.upsert({
      where: { userId_dismissedUserId: { userId: me, dismissedUserId: other } },
      create: { userId: me, dismissedUserId: other },
      update: {},
    });
    res.json({ ok: true });
  },
);

/** GET /v1/tictactoe/notifications?limit=30 */
router.get("/notifications", requireAuth, async (req: AuthedRequest, res) => {
  const me = req.auth!.user.id;
  const limitRaw = Number(req.query.limit);
  const limit = Number.isInteger(limitRaw) && limitRaw >= 1 && limitRaw <= 50 ? limitRaw : 30;

  const [rows, unread] = await Promise.all([
    prisma.notification.findMany({
      where: { userId: me, app: "tictactoe" },
      orderBy: { createdAt: "desc" },
      take: limit,
      include: { actor: { select: personCardSelect } },
    }),
    prisma.notification.count({ where: { userId: me, app: "tictactoe", readAt: null } }),
  ]);

  const friendshipIds = rows.map((r) => r.friendshipId).filter((v): v is string => Boolean(v));
  const links = friendshipIds.length
    ? await prisma.friendship.findMany({
        where: { id: { in: friendshipIds }, OR: [{ fromUserId: me }, { toUserId: me }] },
        select: { id: true, status: true, fromUserId: true },
      })
    : [];
  const linkById = new Map(links.map((l) => [l.id, l]));

  res.json({
    ok: true,
    unread,
    notifications: rows.map((r) => {
      const link = r.friendshipId ? linkById.get(r.friendshipId) : undefined;
      return {
        id: r.id,
        type: r.type,
        readAt: r.readAt,
        createdAt: r.createdAt,
        actor: r.actor ? personCard(r.actor) : null,
        friendship: link
          ? {
              id: link.id,
              status: link.status,
              direction: link.fromUserId === me ? "outgoing" : "incoming",
            }
          : null,
      };
    }),
  });
});

/** POST /v1/tictactoe/notifications/read — { ids?: string[] } (no ids = all). */
router.post("/notifications/read", requireAuth, async (req: AuthedRequest, res) => {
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
      app: "tictactoe",
      readAt: null,
      ...(parsed.data.ids ? { id: { in: parsed.data.ids } } : {}),
    },
    data: { readAt: new Date() },
  });
  res.json({ ok: true, marked: count });
});

/** GET /v1/tictactoe/users/:userId — public profile (contact details only if the owner made them public). */
router.get("/users/:userId", requireAuth, profileLimit, async (req: AuthedRequest, res) => {
  const me = req.auth!.user.id;
  const id = String(req.params.userId);
  const user = await prisma.user.findFirst({ where: { id, disabledAt: null } });
  if (!user) {
    res.status(404).json({ ok: false, error: "User not found." });
    return;
  }

  const [mine, theirs, link] = await Promise.all([
    friendIds(me),
    friendIds(id),
    prisma.friendship.findFirst({
      where: {
        OR: [
          { fromUserId: me, toUserId: id },
          { fromUserId: id, toUserId: me },
        ],
      },
    }),
  ]);
  const theirSet = new Set(theirs);
  const mutualIds = id === me ? [] : mine.filter((f) => theirSet.has(f));
  const preview = mutualIds.length
    ? await prisma.user.findMany({
        where: { id: { in: mutualIds.slice(0, 6) } },
        select: personCardSelect,
      })
    : [];

  res.json({
    ok: true,
    profile: publicProfile(user),
    friendCount: theirs.length,
    mutualCount: mutualIds.length,
    mutualPreview: preview.map(personCard),
    friendship: link
      ? {
          id: link.id,
          status: link.status,
          direction: link.fromUserId === me ? "outgoing" : "incoming",
        }
      : null,
    isMe: id === me,
  });
});

export default router;
