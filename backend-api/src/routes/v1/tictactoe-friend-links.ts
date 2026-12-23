import { randomBytes } from "node:crypto";
import { Router } from "express";
import { prisma } from "@/db";
import { personCard, personCardSelect } from "@/lib/public-card";
import { requireAuth, type AuthedRequest } from "@/middleware/auth";
import { rateLimit } from "@/middleware/rate-limit";
import { notify } from "@/routes/v1/tictactoe-people";

/**
 * Personal "add me" links — the player shares one URL over WhatsApp,
 * Messenger, Telegram or email; whoever opens it, signs in and accepts
 * becomes their friend (both sides agreed: one shared, the other accepted).
 */
const router: Router = Router();
router.param("code", (_req, res, next, value) => {
  if (typeof value === "string" && /^[A-Za-z0-9_-]{8,24}$/.test(value)) next();
  else res.status(404).json({ ok: false, error: "This invite link doesn't work any more." });
});

const linkLimit = rateLimit({ name: "ttt-friend-link", windowMs: 10 * 60_000, max: 20 });
const acceptLimit = rateLimit({ name: "ttt-friend-link-accept", windowMs: 10 * 60_000, max: 30 });

const newCode = () => randomBytes(9).toString("base64url");

/** GET /v1/tictactoe/friend-link — my link (created on first ask). */
router.get("/friend-link", requireAuth, async (req: AuthedRequest, res) => {
  const me = req.auth!.user.id;
  const link =
    (await prisma.friendInviteLink.findUnique({ where: { userId: me } })) ??
    (await prisma.friendInviteLink.create({ data: { userId: me, code: newCode() } }));
  res.json({ ok: true, link: { code: link.code, uses: link.uses, createdAt: link.createdAt } });
});

/** POST /v1/tictactoe/friend-link/reset — new code; the old link stops working. */
router.post("/friend-link/reset", requireAuth, linkLimit, async (req: AuthedRequest, res) => {
  const me = req.auth!.user.id;
  const link = await prisma.friendInviteLink.upsert({
    where: { userId: me },
    create: { userId: me, code: newCode() },
    update: { code: newCode(), uses: 0 },
  });
  res.json({ ok: true, link: { code: link.code, uses: link.uses, createdAt: link.createdAt } });
});

async function findLink(code: string) {
  const link = await prisma.friendInviteLink.findUnique({
    where: { code },
    include: { user: { select: { ...personCardSelect, disabledAt: true } } },
  });
  return link && !link.user.disabledAt ? link : null;
}

/** GET /v1/tictactoe/friend-link/:code — public: who invited you (for the landing page + link preview). */
router.get("/friend-link/:code", async (req, res) => {
  const link = await findLink(String(req.params.code));
  if (!link) {
    res.status(404).json({ ok: false, error: "This invite link doesn't work any more." });
    return;
  }
  res.json({ ok: true, from: personCard(link.user) });
});

/** POST /v1/tictactoe/friend-link/:code/accept — become friends with the link owner. */
router.post("/friend-link/:code/accept", requireAuth, acceptLimit, async (req: AuthedRequest, res) => {
  const me = req.auth!.user.id;
  const link = await findLink(String(req.params.code));
  if (!link) {
    res.status(404).json({ ok: false, error: "This invite link doesn't work any more." });
    return;
  }
  const owner = link.userId;
  const from = personCard(link.user);
  if (owner === me) {
    res.status(400).json({ ok: false, error: "That's your own invite link — send it to a friend." });
    return;
  }

  const existing = await prisma.friendship.findFirst({
    where: {
      OR: [
        { fromUserId: owner, toUserId: me },
        { fromUserId: me, toUserId: owner },
      ],
    },
  });
  if (existing?.status === "accepted") {
    res.json({ ok: true, status: "already", friend: from });
    return;
  }

  const friendship = existing
    ? await prisma.friendship.update({ where: { id: existing.id }, data: { status: "accepted" } })
    : await prisma.friendship.create({ data: { fromUserId: owner, toUserId: me, status: "accepted" } });

  await prisma.notification.updateMany({
    where: { friendshipId: friendship.id, readAt: null },
    data: { readAt: new Date() },
  });
  await prisma.friendInviteLink.update({ where: { id: link.id }, data: { uses: { increment: 1 } } });
  await notify({ userId: owner, actorId: me, type: "friend_accepted", friendshipId: friendship.id });

  res.status(201).json({ ok: true, status: "friends", friend: from });
});

export default router;
