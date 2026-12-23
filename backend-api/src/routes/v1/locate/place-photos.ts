import { Router, type Response } from "express";
import multer from "multer";
import { z } from "zod";
import { prisma } from "@/db";
import {
  findOwnedPlace,
  loadOwnerView,
  MAX_PHOTOS_PER_PLACE,
  validationError,
} from "@/routes/v1/locate/place-views";
import {
  buildObjectKey,
  deleteObject,
  formatStorageError,
  storageConfigured,
  uploadObject,
} from "@/lib/storage";
import { uploadKindMeta } from "@/lib/upload-kinds";
import { validateUploadedImage } from "@/lib/validate-image";
import type { AuthedRequest } from "@/middleware/auth";
import { rateLimit } from "@/middleware/rate-limit";
import { idSchema, rejectBadId } from "@/lib/validation";

const KIND = "place-images" as const;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: uploadKindMeta(KIND).maxBytes, files: 1 },
});

const dimsSchema = z.object({
  width: z.coerce.number().int().min(32).max(4096),
  height: z.coerce.number().int().min(32).max(4096),
});

const orderSchema = z.object({
  ids: z.array(idSchema).min(1).max(MAX_PHOTOS_PER_PLACE),
});

/** Mounted inside placesRouter after requireAuth — /v1/locate/places/:id/photos… */
const placePhotosRouter: Router = Router();
placePhotosRouter.param("id", rejectBadId);
placePhotosRouter.param("photoId", rejectBadId);

function tooBig(res: Response) {
  res.status(400).json({
    ok: false,
    error: `Each photo must be under ${Math.round(uploadKindMeta(KIND).maxBytes / 1024)} KB.`,
  });
}

/** POST /v1/locate/places/:id/photos — multipart `file` (+ width, height). */
placePhotosRouter.post(
  "/:id/photos",
  rateLimit({ name: "locate-photo-upload", windowMs: 10 * 60_000, max: 40 }),
  (req: AuthedRequest, res) => {
  upload.single("file")(req, res, async (err) => {
    if (err) {
      if ((err as { code?: string }).code === "LIMIT_FILE_SIZE") tooBig(res);
      else res.status(400).json({ ok: false, error: "Upload rejected." });
      return;
    }
    try {
      if (!storageConfigured()) {
        res.status(503).json({ ok: false, error: "Photo storage is not configured." });
        return;
      }
      const place = await findOwnedPlace(req);
      if (!place) {
        res.status(404).json({ ok: false, error: "Place not found." });
        return;
      }
      const file = req.file;
      if (!file) {
        res.status(400).json({ ok: false, error: "Missing file field." });
        return;
      }
      const dims = dimsSchema.safeParse(req.body);
      if (!dims.success) {
        validationError(res, dims.error);
        return;
      }
      const checked = validateUploadedImage({
        kind: KIND,
        buffer: file.buffer,
        declaredMime: file.mimetype,
      });
      if (!checked.ok) {
        res.status(400).json({ ok: false, error: checked.error });
        return;
      }
      if (checked.mime !== "image/jpeg" && checked.mime !== "image/webp") {
        res.status(400).json({ ok: false, error: "Place photos must be JPEG or WebP." });
        return;
      }

      const existing = await prisma.savedPlacePhoto.findMany({
        where: { placeId: place.id },
        select: { position: true },
      });
      if (existing.length >= MAX_PHOTOS_PER_PLACE) {
        res.status(409).json({
          ok: false,
          error: `A place can have up to ${MAX_PHOTOS_PER_PLACE} photos.`,
        });
        return;
      }

      const stored = await uploadObject({
        key: buildObjectKey({ kind: KIND, mime: checked.mime, slug: place.name }),
        body: file.buffer,
        contentType: checked.mime,
        kind: KIND,
      });

      await prisma.savedPlacePhoto.create({
        data: {
          placeId: place.id,
          key: stored.key,
          url: stored.url,
          width: dims.data.width,
          height: dims.data.height,
          bytes: checked.size,
          position: existing.reduce((m, p) => Math.max(m, p.position + 1), 0),
        },
      });
      res.status(201).json({ ok: true, place: await loadOwnerView(place.id) });
    } catch (e) {
      const formatted = formatStorageError(e);
      console.error("[places/photos/upload]", e);
      res.status(formatted.status).json({ ok: false, error: formatted.message });
    }
  });
});

/** PUT /v1/locate/places/:id/photos/order — { ids } first = cover. */
placePhotosRouter.put("/:id/photos/order", async (req: AuthedRequest, res) => {
  const parsed = orderSchema.safeParse(req.body);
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
    const photos = await prisma.savedPlacePhoto.findMany({
      where: { placeId: place.id },
      select: { id: true },
    });
    const known = new Set(photos.map((p) => p.id));
    const ids = parsed.data.ids;
    if (ids.length !== known.size || new Set(ids).size !== ids.length || ids.some((id) => !known.has(id))) {
      res.status(400).json({ ok: false, error: "Send every photo id exactly once." });
      return;
    }
    await prisma.$transaction(
      ids.map((id, position) =>
        prisma.savedPlacePhoto.update({ where: { id }, data: { position } }),
      ),
    );
    res.json({ ok: true, place: await loadOwnerView(place.id) });
  } catch (e) {
    console.error("[places/photos/order]", e);
    res.status(500).json({ ok: false, error: "Could not reorder photos." });
  }
});

/** DELETE /v1/locate/places/:id/photos/:photoId */
placePhotosRouter.delete("/:id/photos/:photoId", async (req: AuthedRequest, res) => {
  try {
    const place = await findOwnedPlace(req);
    if (!place) {
      res.status(404).json({ ok: false, error: "Place not found." });
      return;
    }
    const photo = await prisma.savedPlacePhoto.findFirst({
      where: { id: String(req.params.photoId), placeId: place.id },
    });
    if (!photo) {
      res.status(404).json({ ok: false, error: "Photo not found." });
      return;
    }
    await prisma.savedPlacePhoto.delete({ where: { id: photo.id } });
    await deleteObject(photo.key).catch((e) =>
      console.error("[places/photos/delete-object]", e),
    );
    res.json({ ok: true, place: await loadOwnerView(place.id) });
  } catch (e) {
    console.error("[places/photos/delete]", e);
    res.status(500).json({ ok: false, error: "Could not delete photo." });
  }
});

export default placePhotosRouter;
