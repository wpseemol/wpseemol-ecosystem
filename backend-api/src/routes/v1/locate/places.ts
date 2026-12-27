import { randomBytes } from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import { prisma } from "@/db";
import {
  findOwnedPlace,
  loadOwnerView,
  ownerInclude,
  ownerView,
  photoView,
  publicInclude,
  sharedView,
  validationError,
} from "@/routes/v1/locate/place-views";
import { deleteObject } from "@/lib/storage";
import { requireAuth, type AuthedRequest } from "@/middleware/auth";
import { rateLimit } from "@/middleware/rate-limit";
import { optionalSafeText, rejectBadId, safeText } from "@/lib/validation";
import placeFriendsRouter from "@/routes/v1/locate/place-friends";
import placePhotosRouter from "@/routes/v1/locate/place-photos";

const MAX_PLACES_PER_USER = 100;

const CATEGORIES = ["home", "school", "work", "shop", "other"] as const;

const createSchema = z.object({
  name: safeText("Name", 80),
  category: z.enum(CATEGORIES).default("other"),
  landmark: optionalSafeText("Landmark", 300, { multiline: true }),
  address: optionalSafeText("Address", 2000, { multiline: true }),
  postcode: optionalSafeText("Postcode", 32),
  lat: z.number().finite().min(-90).max(90),
  lng: z.number().finite().min(-180).max(180),
  accuracyM: z.number().finite().min(0).max(100000).nullable().optional(),
  photosPublic: z.boolean().optional(),
});

const updateSchema = z
  .object({
    name: safeText("Name", 80).optional(),
    category: z.enum(CATEGORIES).optional(),
    landmark: optionalSafeText("Landmark", 300, { multiline: true }),
    address: optionalSafeText("Address", 2000, { multiline: true }),
    postcode: optionalSafeText("Postcode", 32),
    lat: z.number().finite().min(-90).max(90).optional(),
    lng: z.number().finite().min(-180).max(180).optional(),
    photosPublic: z.boolean().optional(),
  })
  .refine((d) => Object.keys(d).length > 0, "Nothing to update.");

function newShareSlug(): string {
  // 12 url-safe chars ≈ 72 bits — unguessable, short enough for a chat link.
  return randomBytes(9).toString("base64url");
}

const placesRouter: Router = Router();
placesRouter.param("id", rejectBadId);
placesRouter.param("photoId", rejectBadId);

/** GET /v1/locate/places/shared/:slug — public view of a place its owner chose to share. */
placesRouter.get("/shared/:slug", async (req, res) => {
  const slug = String(req.params.slug || "");
  if (!/^[A-Za-z0-9_-]{8,24}$/.test(slug)) {
    res.status(404).json({ ok: false, error: "Shared place not found." });
    return;
  }
  try {
    const place = await prisma.savedPlace.findUnique({
      where: { shareSlug: slug },
      include: publicInclude,
    });
    if (!place || place.user.disabledAt) {
      res.status(404).json({ ok: false, error: "Shared place not found." });
      return;
    }
    res.json({ ok: true, place: sharedView(place) });
  } catch (err) {
    console.error("[places/shared]", err);
    res.status(500).json({ ok: false, error: "Could not load place." });
  }
});

/**
 * GET /v1/locate/places/photo/:photoId — public cover/photo when the owner
 * marked photos public. Does not require a place public link; the cuid is
 * unguessable and private photos 404.
 */
placesRouter.get("/photo/:photoId", async (req, res) => {
  try {
    const photo = await prisma.savedPlacePhoto.findUnique({
      where: { id: String(req.params.photoId) },
      include: {
        place: {
          select: {
            photosPublic: true,
            user: { select: { disabledAt: true } },
          },
        },
      },
    });
    if (
      !photo ||
      !photo.place.photosPublic ||
      photo.place.user.disabledAt
    ) {
      res.status(404).json({ ok: false, error: "Photo not found." });
      return;
    }
    res.json({ ok: true, photo: photoView(photo) });
  } catch (err) {
    console.error("[places/photo]", err);
    res.status(500).json({ ok: false, error: "Could not load photo." });
  }
});

placesRouter.use(requireAuth);

/** Any change (create, edit, photos, sends) — generous, stops scripted floods. */
const writeLimit = rateLimit({ name: "locate-write", windowMs: 10 * 60_000, max: 300 });
placesRouter.use((req, res, next) =>
  req.method === "GET" ? next() : writeLimit(req, res, next),
);

placesRouter.use(placePhotosRouter);
placesRouter.use(placeFriendsRouter);

placesRouter.get("/", async (req: AuthedRequest, res) => {
  try {
    const places = await prisma.savedPlace.findMany({
      where: { userId: req.auth!.user.id },
      orderBy: { createdAt: "desc" },
      take: MAX_PLACES_PER_USER,
      include: ownerInclude,
    });
    res.json({ ok: true, places: places.map(ownerView) });
  } catch (err) {
    console.error("[places/list]", err);
    res.status(500).json({ ok: false, error: "Could not load saved places." });
  }
});

placesRouter.post(
  "/",
  rateLimit({ name: "locate-create", windowMs: 10 * 60_000, max: 30 }),
  async (req: AuthedRequest, res) => {
  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success) {
    validationError(res, parsed.error);
    return;
  }
  const d = parsed.data;
  try {
    const count = await prisma.savedPlace.count({
      where: { userId: req.auth!.user.id },
    });
    if (count >= MAX_PLACES_PER_USER) {
      res.status(409).json({
        ok: false,
        error: `You can save up to ${MAX_PLACES_PER_USER} places. Delete one first.`,
      });
      return;
    }
    const place = await prisma.savedPlace.create({
      data: {
        userId: req.auth!.user.id,
        name: d.name,
        category: d.category,
        landmark: d.landmark ?? null,
        address: d.address ?? null,
        postcode: d.postcode ?? null,
        lat: d.lat,
        lng: d.lng,
        accuracyM: d.accuracyM != null ? Math.round(d.accuracyM) : null,
        photosPublic: d.photosPublic ?? false,
      },
      include: ownerInclude,
    });
    res.status(201).json({ ok: true, place: ownerView(place) });
  } catch (err) {
    console.error("[places/create]", err);
    res.status(500).json({ ok: false, error: "Could not save place." });
  }
});

placesRouter.patch("/:id", async (req: AuthedRequest, res) => {
  const parsed = updateSchema.safeParse(req.body);
  if (!parsed.success) {
    validationError(res, parsed.error);
    return;
  }
  try {
    const existing = await findOwnedPlace(req);
    if (!existing) {
      res.status(404).json({ ok: false, error: "Place not found." });
      return;
    }
    const place = await prisma.savedPlace.update({
      where: { id: existing.id },
      data: parsed.data,
      include: ownerInclude,
    });
    res.json({ ok: true, place: ownerView(place) });
  } catch (err) {
    console.error("[places/update]", err);
    res.status(500).json({ ok: false, error: "Could not update place." });
  }
});

placesRouter.delete("/:id", async (req: AuthedRequest, res) => {
  try {
    const existing = await findOwnedPlace(req);
    if (!existing) {
      res.status(404).json({ ok: false, error: "Place not found." });
      return;
    }
    const photos = await prisma.savedPlacePhoto.findMany({
      where: { placeId: existing.id },
      select: { key: true },
    });
    await prisma.savedPlace.delete({ where: { id: existing.id } });
    await Promise.allSettled(photos.map((p) => deleteObject(p.key)));
    res.json({ ok: true });
  } catch (err) {
    console.error("[places/delete]", err);
    res.status(500).json({ ok: false, error: "Could not delete place." });
  }
});

/** POST /v1/locate/places/:id/share — turn on the public link (idempotent). */
placesRouter.post("/:id/share", async (req: AuthedRequest, res) => {
  try {
    const existing = await findOwnedPlace(req);
    if (!existing) {
      res.status(404).json({ ok: false, error: "Place not found." });
      return;
    }
    if (!existing.shareSlug) {
      await prisma.savedPlace.update({
        where: { id: existing.id },
        data: { shareSlug: newShareSlug() },
      });
    }
    res.json({ ok: true, place: await loadOwnerView(existing.id) });
  } catch (err) {
    console.error("[places/share]", err);
    res.status(500).json({ ok: false, error: "Could not create share link." });
  }
});

/** DELETE /v1/locate/places/:id/share — stop sharing; the old link stops working. */
placesRouter.delete("/:id/share", async (req: AuthedRequest, res) => {
  try {
    const existing = await findOwnedPlace(req);
    if (!existing) {
      res.status(404).json({ ok: false, error: "Place not found." });
      return;
    }
    await prisma.savedPlace.update({
      where: { id: existing.id },
      data: { shareSlug: null },
    });
    res.json({ ok: true, place: await loadOwnerView(existing.id) });
  } catch (err) {
    console.error("[places/unshare]", err);
    res.status(500).json({ ok: false, error: "Could not stop sharing." });
  }
});

export default placesRouter;
