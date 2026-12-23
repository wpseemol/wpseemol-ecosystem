import { randomBytes } from "node:crypto";
import type { SavedPlace, User } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";
import { prisma } from "@/db";
import { requireAuth, type AuthedRequest } from "@/middleware/auth";

const MAX_PLACES_PER_USER = 100;

const CATEGORIES = ["home", "school", "work", "shop", "other"] as const;

const optionalText = (max: number) =>
  z.preprocess(
    (v) => (typeof v === "string" && v.trim() === "" ? null : v),
    z.string().trim().max(max).nullable().optional(),
  );

const createSchema = z.object({
  name: z.string().trim().min(1, "Give the place a name.").max(80),
  category: z.enum(CATEGORIES).default("other"),
  landmark: optionalText(300),
  address: optionalText(500),
  lat: z.number().finite().min(-90).max(90),
  lng: z.number().finite().min(-180).max(180),
  accuracyM: z.number().finite().min(0).max(100000).nullable().optional(),
});

const updateSchema = z
  .object({
    name: z.string().trim().min(1).max(80).optional(),
    category: z.enum(CATEGORIES).optional(),
    landmark: optionalText(300),
    address: optionalText(500),
    lat: z.number().finite().min(-90).max(90).optional(),
    lng: z.number().finite().min(-180).max(180).optional(),
  })
  .refine((d) => Object.keys(d).length > 0, "Nothing to update.");

function newShareSlug(): string {
  // 12 url-safe chars ≈ 72 bits — unguessable, short enough for a chat link.
  return randomBytes(9).toString("base64url");
}

function ownerView(p: SavedPlace) {
  return {
    id: p.id,
    name: p.name,
    category: p.category,
    landmark: p.landmark,
    address: p.address,
    lat: p.lat,
    lng: p.lng,
    accuracyM: p.accuracyM,
    shareSlug: p.shareSlug,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  };
}

/** What anyone with the share link sees — no ids, emails or contact details. */
function sharedView(
  p: SavedPlace & {
    user: Pick<User, "name" | "firstName" | "username" | "imageUrl" | "googleImageUrl">;
  },
) {
  return {
    name: p.name,
    category: p.category,
    landmark: p.landmark,
    address: p.address,
    lat: p.lat,
    lng: p.lng,
    accuracyM: p.accuracyM,
    updatedAt: p.updatedAt,
    sharedBy: {
      name:
        p.user.firstName?.trim() ||
        p.user.name?.trim().split(/\s+/)[0] ||
        p.user.username ||
        null,
      image: p.user.imageUrl || p.user.googleImageUrl || null,
    },
  };
}

function validationError(res: { status: (n: number) => { json: (b: unknown) => void } }, err: z.ZodError) {
  res.status(400).json({
    ok: false,
    error: err.issues[0]?.message || "Validation failed.",
    issues: err.flatten().fieldErrors,
  });
}

const placesRouter: Router = Router();

/** GET /v1/places/shared/:slug — public view of a place its owner chose to share. */
placesRouter.get("/shared/:slug", async (req, res) => {
  const slug = String(req.params.slug || "");
  if (!/^[A-Za-z0-9_-]{8,24}$/.test(slug)) {
    res.status(404).json({ ok: false, error: "Shared place not found." });
    return;
  }
  try {
    const place = await prisma.savedPlace.findUnique({
      where: { shareSlug: slug },
      include: {
        user: {
          select: {
            name: true,
            firstName: true,
            username: true,
            imageUrl: true,
            googleImageUrl: true,
            disabledAt: true,
          },
        },
      },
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

placesRouter.use(requireAuth);

placesRouter.get("/", async (req: AuthedRequest, res) => {
  try {
    const places = await prisma.savedPlace.findMany({
      where: { userId: req.auth!.user.id },
      orderBy: { createdAt: "desc" },
      take: MAX_PLACES_PER_USER,
    });
    res.json({ ok: true, places: places.map(ownerView) });
  } catch (err) {
    console.error("[places/list]", err);
    res.status(500).json({ ok: false, error: "Could not load saved places." });
  }
});

placesRouter.post("/", async (req: AuthedRequest, res) => {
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
        lat: d.lat,
        lng: d.lng,
        accuracyM: d.accuracyM != null ? Math.round(d.accuracyM) : null,
      },
    });
    res.status(201).json({ ok: true, place: ownerView(place) });
  } catch (err) {
    console.error("[places/create]", err);
    res.status(500).json({ ok: false, error: "Could not save place." });
  }
});

async function findOwned(req: AuthedRequest) {
  return prisma.savedPlace.findFirst({
    where: { id: String(req.params.id), userId: req.auth!.user.id },
  });
}

placesRouter.patch("/:id", async (req: AuthedRequest, res) => {
  const parsed = updateSchema.safeParse(req.body);
  if (!parsed.success) {
    validationError(res, parsed.error);
    return;
  }
  try {
    const existing = await findOwned(req);
    if (!existing) {
      res.status(404).json({ ok: false, error: "Place not found." });
      return;
    }
    const place = await prisma.savedPlace.update({
      where: { id: existing.id },
      data: parsed.data,
    });
    res.json({ ok: true, place: ownerView(place) });
  } catch (err) {
    console.error("[places/update]", err);
    res.status(500).json({ ok: false, error: "Could not update place." });
  }
});

placesRouter.delete("/:id", async (req: AuthedRequest, res) => {
  try {
    const existing = await findOwned(req);
    if (!existing) {
      res.status(404).json({ ok: false, error: "Place not found." });
      return;
    }
    await prisma.savedPlace.delete({ where: { id: existing.id } });
    res.json({ ok: true });
  } catch (err) {
    console.error("[places/delete]", err);
    res.status(500).json({ ok: false, error: "Could not delete place." });
  }
});

/** POST /v1/places/:id/share — turn on the public link (idempotent). */
placesRouter.post("/:id/share", async (req: AuthedRequest, res) => {
  try {
    const existing = await findOwned(req);
    if (!existing) {
      res.status(404).json({ ok: false, error: "Place not found." });
      return;
    }
    if (existing.shareSlug) {
      res.json({ ok: true, place: ownerView(existing) });
      return;
    }
    const place = await prisma.savedPlace.update({
      where: { id: existing.id },
      data: { shareSlug: newShareSlug() },
    });
    res.json({ ok: true, place: ownerView(place) });
  } catch (err) {
    console.error("[places/share]", err);
    res.status(500).json({ ok: false, error: "Could not create share link." });
  }
});

/** DELETE /v1/places/:id/share — stop sharing; the old link stops working. */
placesRouter.delete("/:id/share", async (req: AuthedRequest, res) => {
  try {
    const existing = await findOwned(req);
    if (!existing) {
      res.status(404).json({ ok: false, error: "Place not found." });
      return;
    }
    const place = await prisma.savedPlace.update({
      where: { id: existing.id },
      data: { shareSlug: null },
    });
    res.json({ ok: true, place: ownerView(place) });
  } catch (err) {
    console.error("[places/unshare]", err);
    res.status(500).json({ ok: false, error: "Could not stop sharing." });
  }
});

export default placesRouter;
