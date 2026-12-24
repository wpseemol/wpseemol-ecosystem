import { Router } from "express";
import multer from "multer";
import { z } from "zod";
import { prisma } from "@/db";
import {
  buildObjectKey,
  formatStorageError,
  storageConfigured,
  uploadObject,
} from "@/lib/storage";
import {
  ADMIN_ONLY_UPLOAD_KINDS,
  ROUTE_ONLY_UPLOAD_KINDS,
  UPLOAD_KINDS,
  uploadKindMeta,
  uploadKindSchema,
  type UploadKind,
} from "@/lib/upload-kinds";
import { validateUploadedImage } from "@/lib/validate-image";
import { publicUser } from "@/lib/session";
import { requireAuth, type AuthedRequest } from "@/middleware/auth";
import { rateLimit } from "@/middleware/rate-limit";

const uploadLimit = rateLimit({ name: "uploads", windowMs: 10 * 60_000, max: 60 });

/** Ceiling for multer; per-kind max is enforced in validateUploadedImage. */
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter(_req, file, cb) {
    const ok =
      file.mimetype === "image/jpeg" ||
      file.mimetype === "image/png" ||
      file.mimetype === "image/webp" ||
      file.mimetype === "image/gif";
    if (!ok) {
      cb(new Error("Only JPEG, PNG, WebP, or GIF images are allowed."));
      return;
    }
    cb(null, true);
  },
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

function multerErrorMessage(err: unknown): string | null {
  if (!err || typeof err !== "object") return null;
  const e = err as { code?: string; message?: string };
  if (e.code === "LIMIT_FILE_SIZE") {
    return "File too large (max 5 MB at the transport layer).";
  }
  if (e.code === "LIMIT_UNEXPECTED_FILE") {
    return "Unexpected file field. Use field name `file`.";
  }
  if (typeof e.message === "string" && e.message.includes("Only JPEG")) {
    return e.message;
  }
  return null;
}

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

  const checked = validateUploadedImage({
    kind,
    buffer: file.buffer,
    declaredMime: file.mimetype,
  });
  if (!checked.ok) {
    res.status(400).json({ ok: false, error: checked.error });
    return;
  }

  const slugParsed = z
    .string()
    .trim()
    .max(40)
    .regex(/^[a-zA-Z0-9_-]*$/, "Slug: letters, numbers, _ and - only")
    .optional()
    .safeParse(typeof req.body?.slug === "string" ? req.body.slug : undefined);

  if (!slugParsed.success) {
    res.status(400).json({
      ok: false,
      error: "Invalid slug.",
      issues: slugParsed.error.flatten().fieldErrors,
    });
    return;
  }

  const key = buildObjectKey({
    kind,
    mime: checked.mime,
    // Profile photos are named after the username; other kinds use the optional `slug` field
    slug:
      slugParsed.data ||
      (kind === "user-images" ? req.auth!.user.username || undefined : undefined),
  });

  const stored = await uploadObject({
    key,
    body: file.buffer,
    contentType: checked.mime,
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
    bytes: checked.size,
    maxBytes: uploadKindMeta(kind).maxBytes,
    ...(user ? { user } : {}),
  });
}

export function runUpload(
  req: AuthedRequest,
  res: import("express").Response,
  kind: UploadKind,
  opts?: { updateUserAvatar?: boolean },
) {
  upload.single("file")(req, res, async (err) => {
    const multerMsg = multerErrorMessage(err);
    if (multerMsg) {
      res.status(400).json({ ok: false, error: multerMsg });
      return;
    }
    if (err) {
      console.error("[uploads/multer]", err);
      res.status(400).json({
        ok: false,
        error: err instanceof Error ? err.message : "Upload rejected.",
      });
      return;
    }

    try {
      await handleTypedUpload(req, res, kind, opts);
    } catch (e) {
      const formatted = formatStorageError(e);
      console.error(`[uploads/${kind}]`, formatted.code || "", e);
      res.status(formatted.status).json({
        ok: false,
        error: formatted.message,
        ...(formatted.code ? { code: formatted.code } : {}),
      });
    }
  });
}

/**
 * POST /v1/uploads/avatar — alias → user-images (+ updates profile)
 */
uploadsRouter.post("/avatar", requireAuth, uploadLimit, (req: AuthedRequest, res) => {
  runUpload(req, res, "user-images", { updateUserAvatar: true });
});

/**
 * POST /v1/uploads/:kind
 */
uploadsRouter.post("/:kind", requireAuth, uploadLimit, (req: AuthedRequest, res) => {
  const parsed = uploadKindSchema.safeParse(req.params.kind);
  if (!parsed.success) {
    res.status(400).json({
      ok: false,
      error: "Invalid upload kind.",
      allowed: Object.keys(UPLOAD_KINDS),
    });
    return;
  }
  if (ADMIN_ONLY_UPLOAD_KINDS.includes(parsed.data)) {
    res.status(403).json({ ok: false, error: "This upload kind is admin only." });
    return;
  }
  if (ROUTE_ONLY_UPLOAD_KINDS.includes(parsed.data)) {
    res.status(403).json({ ok: false, error: "Upload this kind through its own API." });
    return;
  }

  runUpload(req, res, parsed.data, {
    updateUserAvatar: parsed.data === "user-images",
  });
});

export default uploadsRouter;
