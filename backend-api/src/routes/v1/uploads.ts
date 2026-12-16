import { Router } from "express";
import multer from "multer";
import { z } from "zod";
import { prisma } from "@/db";
import {
  assertImageMime,
  buildObjectKey,
  storageConfigured,
  uploadObject,
} from "@/lib/storage";
import {
  UPLOAD_KINDS,
  uploadKindMeta,
  uploadKindSchema,
  type UploadKind,
} from "@/lib/upload-kinds";
import { publicUser } from "@/lib/session";
import { requireAuth, type AuthedRequest } from "@/middleware/auth";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

const uploadsRouter: Router = Router();

uploadsRouter.get("/kinds", (_req, res) => {
  res.json({
    ok: true,
    kinds: Object.entries(UPLOAD_KINDS).map(([id, meta]) => ({
      id,
      folder: meta.folder,
      label: meta.label,
      maxBytes: meta.maxBytes,
    })),
  });
});

async function handleTypedUpload(
  req: AuthedRequest,
  res: import("express").Response,
  kind: UploadKind,
  opts?: { updateUserAvatar?: boolean },
) {
  if (!storageConfigured()) {
    res.status(503).json({
      ok: false,
      error: "Object storage is not configured on the API.",
    });
    return;
  }

  const file = req.file;
  if (!file) {
    res.status(400).json({ ok: false, error: "Missing file field." });
    return;
  }

  const meta = uploadKindMeta(kind);
  if (file.size > meta.maxBytes) {
    res.status(400).json({
      ok: false,
      error: `File too large for ${kind} (max ${Math.round(meta.maxBytes / 1024)} KB).`,
    });
    return;
  }

  assertImageMime(file.mimetype);

  const slugParsed = z
    .string()
    .trim()
    .max(40)
    .optional()
    .safeParse(typeof req.body?.slug === "string" ? req.body.slug : undefined);

  const key = buildObjectKey({
    kind,
    ownerId: req.auth!.user.id,
    mime: file.mimetype,
    slug: slugParsed.success ? slugParsed.data : undefined,
  });

  const stored = await uploadObject({
    key,
    body: file.buffer,
    contentType: file.mimetype,
    kind,
  });

  let user = undefined;
  if (opts?.updateUserAvatar) {
    user = publicUser(
      await prisma.user.update({
        where: { id: req.auth!.user.id },
        data: { imageUrl: stored.url },
      }),
    );
  }

  res.status(201).json({
    ok: true,
    kind: stored.kind,
    folder: stored.folder,
    url: stored.url,
    key: stored.key,
    ...(user ? { user } : {}),
  });
}

/**
 * POST /v1/uploads/avatar — alias → user-images (+ updates profile)
 * Registered before /:kind so "avatar" is not parsed as a kind.
 */
uploadsRouter.post(
  "/avatar",
  requireAuth,
  upload.single("file"),
  async (req: AuthedRequest, res) => {
    try {
      await handleTypedUpload(req, res, "user-images", {
        updateUserAvatar: true,
      });
    } catch (err) {
      console.error("[uploads/avatar]", err);
      const message = err instanceof Error ? err.message : "Upload failed.";
      const status = message.includes("Only JPEG") ? 400 : 500;
      res.status(status).json({ ok: false, error: message });
    }
  },
);

/**
 * POST /v1/uploads/:kind
 * kinds: user-images | blog-images | blog-category-images | project-images
 * multipart: `file` (+ optional `slug`)
 * user-images also updates the signed-in user's profile photo.
 */
uploadsRouter.post(
  "/:kind",
  requireAuth,
  upload.single("file"),
  async (req: AuthedRequest, res) => {
    const parsed = uploadKindSchema.safeParse(req.params.kind);
    if (!parsed.success) {
      res.status(400).json({
        ok: false,
        error: "Invalid upload kind.",
        allowed: Object.keys(UPLOAD_KINDS),
      });
      return;
    }

    try {
      await handleTypedUpload(req, res, parsed.data, {
        updateUserAvatar: parsed.data === "user-images",
      });
    } catch (err) {
      console.error(`[uploads/${parsed.data}]`, err);
      const message = err instanceof Error ? err.message : "Upload failed.";
      const status =
        message.includes("Only JPEG") || message.includes("too large")
          ? 400
          : 500;
      res.status(status).json({ ok: false, error: message });
    }
  },
);

export default uploadsRouter;
