import { Router } from "express";
import multer from "multer";
import {
  assertImageMime,
  avatarObjectKey,
  storageConfigured,
  uploadObject,
} from "@/lib/storage";
import { prisma } from "@/db";
import { publicUser } from "@/lib/session";
import { requireAuth, type AuthedRequest } from "@/middleware/auth";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024 }, // 2 MB
});

const uploadsRouter: Router = Router();

/**
 * POST /v1/uploads/avatar
 * multipart field: `file` — stores on MinIO (dev) or Cloudflare R2 (prod)
 */
uploadsRouter.post(
  "/avatar",
  requireAuth,
  upload.single("file"),
  async (req: AuthedRequest, res) => {
    try {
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

      assertImageMime(file.mimetype);

      const key = avatarObjectKey(req.auth!.user.id, file.mimetype);
      const stored = await uploadObject({
        key,
        body: file.buffer,
        contentType: file.mimetype,
      });

      const user = await prisma.user.update({
        where: { id: req.auth!.user.id },
        data: { imageUrl: stored.url },
      });

      res.status(201).json({
        ok: true,
        url: stored.url,
        key: stored.key,
        user: publicUser(user),
      });
    } catch (err) {
      console.error("[uploads/avatar]", err);
      const message =
        err instanceof Error ? err.message : "Upload failed.";
      const status = message.includes("Only JPEG") ? 400 : 500;
      res.status(status).json({ ok: false, error: message });
    }
  },
);

export default uploadsRouter;
