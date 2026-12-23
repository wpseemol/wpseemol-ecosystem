import { Router } from "express";
import { z } from "zod";
import { prisma } from "@/db";
import {
  findOwnedPlace,
  inboxInclude,
  inboxView,
  loadOwnerView,
  personSelect,
  personView,
  validationError,
} from "@/routes/v1/locate/place-views";
import type { AuthedRequest } from "@/middleware/auth";
import { rateLimit } from "@/middleware/rate-limit";
import { cleanText, idSchema, optionalSafeText, rejectBadId } from "@/lib/validation";

const MAX_RECIPIENTS_PER_PLACE = 50;

const sendSchema = z.object({
  toUserId: idSchema,
  showPhotos: z.boolean().default(false),
  note: optionalSafeText("Note", 200),
});

/** Mounted inside placesRouter after requireAuth — people, send, inbox. */
const placeFriendsRouter: Router = Router();
placeFriendsRouter.param("id", rejectBadId);
placeFriendsRouter.param("shareId", rejectBadId);

/**
 * GET /v1/locate/places/people?q= — accepted friends + username / exact-email search.
 * Returns public cards only (no emails).
 */
placeFriendsRouter.get(
  "/people",
  rateLimit({ name: "locate-people", windowMs: 60_000, max: 60 }),
  async (req: AuthedRequest, res) => {
  const me = req.auth!.user.id;
  const q = cleanText(typeof req.query.q === "string" ? req.query.q : "")
    .replace(/^@/, "")
    .slice(0, 60);
  try {
    const friendships = await prisma.friendship.findMany({
      where: { status: "accepted", OR: [{ fromUserId: me }, { toUserId: me }] },
      include: {
        fromUser: { select: { ...personSelect, disabledAt: true } },
        toUser: { select: { ...personSelect, disabledAt: true } },
      },
      orderBy: { updatedAt: "desc" },
      take: 200,
    });
    const friends = friendships
      .map((f) => (f.fromUserId === me ? f.toUser : f.fromUser))
      .filter((u) => !u.disabledAt)
      .map(personView);

    let results: ReturnType<typeof personView>[] = [];
    if (q.length >= 2) {
      const users = await prisma.user.findMany({
        where: {
          id: { not: me },
          disabledAt: null,
          OR: [
            { username: { startsWith: q, mode: "insensitive" } },
            ...(q.includes("@") ? [{ email: q.toLowerCase() }] : []),
          ],
        },
        select: personSelect,
        orderBy: { username: "asc" },
        take: 8,
      });
      results = users.map(personView);
    }

    res.json({ ok: true, friends, results });
  } catch (err) {
    console.error("[places/people]", err);
    res.status(500).json({ ok: false, error: "Could not load people." });
  }
});

/** POST /v1/locate/places/:id/send — send (or re-send) a saved place to a user. */
placeFriendsRouter.post(
  "/:id/send",
  rateLimit({ name: "locate-send", windowMs: 10 * 60_000, max: 40 }),
  async (req: AuthedRequest, res) => {
  const parsed = sendSchema.safeParse(req.body);
  if (!parsed.success) {
    validationError(res, parsed.error);
    return;
  }
  const me = req.auth!.user.id;
  const { toUserId, showPhotos, note } = parsed.data;
  if (toUserId === me) {
    res.status(400).json({ ok: false, error: "You can't send a place to yourself." });
    return;
  }
  try {
    const place = await findOwnedPlace(req);
    if (!place) {
      res.status(404).json({ ok: false, error: "Place not found." });
      return;
    }
    const target = await prisma.user.findFirst({
      where: { id: toUserId, disabledAt: null },
      select: { id: true },
    });
    if (!target) {
      res.status(404).json({ ok: false, error: "That user was not found." });
      return;
    }
    const already = await prisma.placeShare.findUnique({
      where: { placeId_toUserId: { placeId: place.id, toUserId } },
      select: { id: true },
    });
    if (!already) {
      const count = await prisma.placeShare.count({ where: { placeId: place.id } });
      if (count >= MAX_RECIPIENTS_PER_PLACE) {
        res.status(409).json({
          ok: false,
          error: `A place can be sent to up to ${MAX_RECIPIENTS_PER_PLACE} people.`,
        });
        return;
      }
    }
    await prisma.placeShare.upsert({
      where: { placeId_toUserId: { placeId: place.id, toUserId } },
      create: { placeId: place.id, fromUserId: me, toUserId, showPhotos, note: note ?? null },
      update: { showPhotos, note: note ?? null, seenAt: null },
    });
    res.json({ ok: true, place: await loadOwnerView(place.id) });
  } catch (err) {
    console.error("[places/send]", err);
    res.status(500).json({ ok: false, error: "Could not send place." });
  }
});

/** PATCH /v1/locate/places/:id/send/:shareId — { showPhotos } for one recipient. */
placeFriendsRouter.patch("/:id/send/:shareId", async (req: AuthedRequest, res) => {
  const parsed = z.object({ showPhotos: z.boolean() }).safeParse(req.body);
  if (!parsed.success) {
    validationError(res, parsed.error);
    return;
  }
  try {
    const place = await findOwnedPlace(req);
    if (!place) {
      res.status(404).json({ ok: false, error: "Place not found." });
      return;
    }
    const updated = await prisma.placeShare.updateMany({
      where: { id: String(req.params.shareId), placeId: place.id },
      data: { showPhotos: parsed.data.showPhotos },
    });
    if (!updated.count) {
      res.status(404).json({ ok: false, error: "Share not found." });
      return;
    }
    res.json({ ok: true, place: await loadOwnerView(place.id) });
  } catch (err) {
    console.error("[places/send/update]", err);
    res.status(500).json({ ok: false, error: "Could not update share." });
  }
});

/** DELETE /v1/locate/places/:id/send/:shareId — un-send; it leaves their list. */
placeFriendsRouter.delete("/:id/send/:shareId", async (req: AuthedRequest, res) => {
  try {
    const place = await findOwnedPlace(req);
    if (!place) {
      res.status(404).json({ ok: false, error: "Place not found." });
      return;
    }
    await prisma.placeShare.deleteMany({
      where: { id: String(req.params.shareId), placeId: place.id },
    });
    res.json({ ok: true, place: await loadOwnerView(place.id) });
  } catch (err) {
    console.error("[places/send/delete]", err);
    res.status(500).json({ ok: false, error: "Could not remove share." });
  }
});

/** GET /v1/locate/places/inbox — places other users sent me. */
placeFriendsRouter.get("/inbox", async (req: AuthedRequest, res) => {
  try {
    const shares = await prisma.placeShare.findMany({
      where: { toUserId: req.auth!.user.id, fromUser: { disabledAt: null } },
      include: inboxInclude,
      orderBy: { updatedAt: "desc" },
      take: 100,
    });
    res.json({
      ok: true,
      shares: shares.map(inboxView),
      unseen: shares.filter((s) => !s.seenAt).length,
    });
  } catch (err) {
    console.error("[places/inbox]", err);
    res.status(500).json({ ok: false, error: "Could not load shared places." });
  }
});

/** GET /v1/locate/places/inbox/count — badge number. */
placeFriendsRouter.get("/inbox/count", async (req: AuthedRequest, res) => {
  try {
    const unseen = await prisma.placeShare.count({
      where: { toUserId: req.auth!.user.id, seenAt: null, fromUser: { disabledAt: null } },
    });
    res.json({ ok: true, unseen });
  } catch (err) {
    console.error("[places/inbox/count]", err);
    res.status(500).json({ ok: false, error: "Could not count shared places." });
  }
});

/** POST /v1/locate/places/inbox/seen — mark everything in my list as seen. */
placeFriendsRouter.post("/inbox/seen", async (req: AuthedRequest, res) => {
  try {
    await prisma.placeShare.updateMany({
      where: { toUserId: req.auth!.user.id, seenAt: null },
      data: { seenAt: new Date() },
    });
    res.json({ ok: true });
  } catch (err) {
    console.error("[places/inbox/seen]", err);
    res.status(500).json({ ok: false, error: "Could not update." });
  }
});

/** DELETE /v1/locate/places/inbox/:shareId — remove a place someone sent me. */
placeFriendsRouter.delete("/inbox/:shareId", async (req: AuthedRequest, res) => {
  try {
    await prisma.placeShare.deleteMany({
      where: { id: String(req.params.shareId), toUserId: req.auth!.user.id },
    });
    res.json({ ok: true });
  } catch (err) {
    console.error("[places/inbox/delete]", err);
    res.status(500).json({ ok: false, error: "Could not remove." });
  }
});

export default placeFriendsRouter;
