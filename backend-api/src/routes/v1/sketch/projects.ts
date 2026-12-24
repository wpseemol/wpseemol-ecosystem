import { promisify } from "node:util";
import { gunzip } from "node:zlib";
import { Router, type Response } from "express";
import multer from "multer";
import { z } from "zod";
import type { SketchProject } from "@prisma/client";
import { prisma } from "@/db";
import {
  buildObjectKey,
  deleteObject,
  formatStorageError,
  readObject,
  storageConfigured,
  uploadObject,
} from "@/lib/storage";
import { uploadKindMeta } from "@/lib/upload-kinds";
import { validateUploadedImage } from "@/lib/validate-image";
import { rejectBadId, safeText } from "@/lib/validation";
import { requireAuth, type AuthedRequest } from "@/middleware/auth";
import { rateLimit } from "@/middleware/rate-limit";

const KIND = "sketch-projects" as const;
export const MAX_SKETCH_PROJECTS_PER_USER = 30;
const MAX_THUMB_BYTES = 300 * 1024;
/** Unpacked JSON ceiling — layer PNGs are base64 inside, so it's much bigger than the gzip. */
const MAX_UNPACKED_BYTES = 64 * 1024 * 1024;
const MAX_SIDE = 10_000;

const gunzipAsync = promisify(gunzip);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: uploadKindMeta(KIND).maxBytes, files: 2, fields: 4 },
}).fields([
  { name: "file", maxCount: 1 },
  { name: "thumb", maxCount: 1 },
]);

const nameSchema = z.object({ name: safeText("Name", 80) });

/** Only the shape we rely on when opening; layer details stay the editor's business. */
const documentSchema = z.object({
  width: z.number().int().min(1).max(MAX_SIDE),
  height: z.number().int().min(1).max(MAX_SIDE),
  layers: z.array(z.object({ id: z.string().max(80) }).passthrough()).min(1).max(300),
});

function validationError(res: Response, err: z.ZodError) {
  res.status(400).json({
    ok: false,
    error: err.issues[0]?.message || "Validation failed.",
    issues: err.flatten().fieldErrors,
  });
}

function projectCard(p: SketchProject) {
  return {
    id: p.id,
    name: p.name,
    width: p.width,
    height: p.height,
    bytes: p.fileBytes,
    thumbUrl: p.thumbUrl,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  };
}

type CheckedUpload =
  | { ok: true; name: string; file: Buffer; thumb: Buffer; thumbMime: string; width: number; height: number }
  | { ok: false; status: number; error: string; issues?: Record<string, string[] | undefined> };

/** Parse the multipart body: name, gzip project `file`, image `thumb`. */
async function checkUpload(req: AuthedRequest): Promise<CheckedUpload> {
  const parsedName = nameSchema.safeParse(req.body);
  if (!parsedName.success) {
    return {
      ok: false,
      status: 400,
      error: parsedName.error.issues[0]?.message || "Validation failed.",
      issues: parsedName.error.flatten().fieldErrors,
    };
  }

  const files = (req.files ?? {}) as Record<string, Express.Multer.File[] | undefined>;
  const file = files.file?.[0];
  const thumb = files.thumb?.[0];
  if (!file || !thumb) {
    return { ok: false, status: 400, error: "Send the project file and its thumbnail." };
  }

  if (file.buffer.length < 18 || file.buffer[0] !== 0x1f || file.buffer[1] !== 0x8b) {
    return { ok: false, status: 400, error: "Project file must be gzip-compressed JSON." };
  }
  let doc: z.infer<typeof documentSchema>;
  try {
    const raw = await gunzipAsync(file.buffer, { maxOutputLength: MAX_UNPACKED_BYTES });
    const parsed = documentSchema.safeParse(JSON.parse(raw.toString("utf8")));
    if (!parsed.success) {
      return { ok: false, status: 400, error: "Project file is not a wpSketch document." };
    }
    doc = parsed.data;
  } catch {
    return { ok: false, status: 400, error: "Project file is damaged or too large." };
  }

  if (thumb.buffer.length > MAX_THUMB_BYTES) {
    return {
      ok: false,
      status: 400,
      error: `Thumbnail must be under ${Math.round(MAX_THUMB_BYTES / 1024)} KB.`,
    };
  }
  const checkedThumb = validateUploadedImage({
    kind: KIND,
    buffer: thumb.buffer,
    declaredMime: thumb.mimetype,
  });
  if (!checkedThumb.ok) return { ok: false, status: 400, error: checkedThumb.error };
  if (checkedThumb.mime !== "image/jpeg" && checkedThumb.mime !== "image/webp") {
    return { ok: false, status: 400, error: "Thumbnail must be JPEG or WebP." };
  }

  return {
    ok: true,
    name: parsedName.data.name,
    file: file.buffer,
    thumb: thumb.buffer,
    thumbMime: checkedThumb.mime,
    width: doc.width,
    height: doc.height,
  };
}

async function storeFiles(checked: Extract<CheckedUpload, { ok: true }>) {
  const fileObj = await uploadObject({
    key: buildObjectKey({ kind: KIND, mime: "application/gzip", slug: checked.name }),
    body: checked.file,
    contentType: "application/gzip",
    kind: KIND,
  });
  try {
    const thumbObj = await uploadObject({
      key: buildObjectKey({ kind: KIND, mime: checked.thumbMime, slug: checked.name }),
      body: checked.thumb,
      contentType: checked.thumbMime,
      kind: KIND,
    });
    return { fileKey: fileObj.key, thumbKey: thumbObj.key, thumbUrl: thumbObj.url };
  } catch (e) {
    await deleteObject(fileObj.key).catch(() => undefined);
    throw e;
  }
}

function dropObjects(keys: string[]) {
  for (const key of keys) {
    deleteObject(key).catch((e) => console.error("[sketch/projects/delete-object]", e));
  }
}

/** Runs multer, then the handler; multipart errors become JSON 400s. */
function withUpload(
  handler: (req: AuthedRequest, res: Response) => Promise<void>,
) {
  return (req: AuthedRequest, res: Response) => {
    upload(req, res, (err) => {
      if (err) {
        const code = (err as { code?: string }).code;
        res.status(400).json({
          ok: false,
          error:
            code === "LIMIT_FILE_SIZE"
              ? `Project is too large to save (max ${Math.round(uploadKindMeta(KIND).maxBytes / 1024 / 1024)} MB compressed). Merge or delete some layers.`
              : "Upload rejected.",
        });
        return;
      }
      void handler(req, res);
    });
  };
}

/** /v1/sketch/projects — the signed-in user's own projects only. */
const projectsRouter: Router = Router();
projectsRouter.param("id", rejectBadId);
projectsRouter.use(requireAuth);

/** GET /v1/sketch/projects — newest first. */
projectsRouter.get("/", async (req: AuthedRequest, res) => {
  try {
    const rows = await prisma.sketchProject.findMany({
      where: { userId: req.auth!.user.id },
      orderBy: { updatedAt: "desc" },
      take: MAX_SKETCH_PROJECTS_PER_USER,
    });
    res.json({
      ok: true,
      projects: rows.map(projectCard),
      limit: MAX_SKETCH_PROJECTS_PER_USER,
    });
  } catch (e) {
    console.error("[sketch/projects/list]", e);
    res.status(500).json({ ok: false, error: "Could not load your projects." });
  }
});

/** POST /v1/sketch/projects — multipart `name`, `file` (gzip JSON), `thumb` (JPEG / WebP). */
projectsRouter.post(
  "/",
  rateLimit({ name: "sketch-project-create", windowMs: 10 * 60_000, max: 30 }),
  withUpload(async (req, res) => {
    try {
      if (!storageConfigured()) {
        res.status(503).json({ ok: false, error: "Project storage is not configured." });
        return;
      }
      const checked = await checkUpload(req);
      if (!checked.ok) {
        res.status(checked.status).json({ ok: false, error: checked.error, issues: checked.issues });
        return;
      }
      const userId = req.auth!.user.id;
      const count = await prisma.sketchProject.count({ where: { userId } });
      if (count >= MAX_SKETCH_PROJECTS_PER_USER) {
        res.status(409).json({
          ok: false,
          error: `You can keep up to ${MAX_SKETCH_PROJECTS_PER_USER} cloud projects. Delete one to save a new one.`,
        });
        return;
      }
      const stored = await storeFiles(checked);
      const row = await prisma.sketchProject.create({
        data: {
          userId,
          name: checked.name,
          width: checked.width,
          height: checked.height,
          fileKey: stored.fileKey,
          fileBytes: checked.file.length,
          thumbKey: stored.thumbKey,
          thumbUrl: stored.thumbUrl,
        },
      });
      res.status(201).json({ ok: true, project: projectCard(row) });
    } catch (e) {
      const formatted = formatStorageError(e);
      console.error("[sketch/projects/create]", e);
      res.status(formatted.status).json({ ok: false, error: formatted.message });
    }
  }),
);

/** PUT /v1/sketch/projects/:id — overwrite with a new save (same multipart fields). */
projectsRouter.put(
  "/:id",
  rateLimit({ name: "sketch-project-save", windowMs: 10 * 60_000, max: 60 }),
  withUpload(async (req, res) => {
    try {
      if (!storageConfigured()) {
        res.status(503).json({ ok: false, error: "Project storage is not configured." });
        return;
      }
      const existing = await prisma.sketchProject.findFirst({
        where: { id: String(req.params.id), userId: req.auth!.user.id },
      });
      if (!existing) {
        res.status(404).json({ ok: false, error: "Project not found." });
        return;
      }
      const checked = await checkUpload(req);
      if (!checked.ok) {
        res.status(checked.status).json({ ok: false, error: checked.error, issues: checked.issues });
        return;
      }
      const stored = await storeFiles(checked);
      const row = await prisma.sketchProject.update({
        where: { id: existing.id },
        data: {
          name: checked.name,
          width: checked.width,
          height: checked.height,
          fileKey: stored.fileKey,
          fileBytes: checked.file.length,
          thumbKey: stored.thumbKey,
          thumbUrl: stored.thumbUrl,
        },
      });
      dropObjects([existing.fileKey, existing.thumbKey]);
      res.json({ ok: true, project: projectCard(row) });
    } catch (e) {
      const formatted = formatStorageError(e);
      console.error("[sketch/projects/save]", e);
      res.status(formatted.status).json({ ok: false, error: formatted.message });
    }
  }),
);

/** PATCH /v1/sketch/projects/:id — { name } rename. */
projectsRouter.patch("/:id", async (req: AuthedRequest, res) => {
  const parsed = nameSchema.safeParse(req.body);
  if (!parsed.success) {
    validationError(res, parsed.error);
    return;
  }
  try {
    const result = await prisma.sketchProject.updateMany({
      where: { id: String(req.params.id), userId: req.auth!.user.id },
      data: { name: parsed.data.name },
    });
    if (result.count === 0) {
      res.status(404).json({ ok: false, error: "Project not found." });
      return;
    }
    const row = await prisma.sketchProject.findUniqueOrThrow({ where: { id: String(req.params.id) } });
    res.json({ ok: true, project: projectCard(row) });
  } catch (e) {
    console.error("[sketch/projects/rename]", e);
    res.status(500).json({ ok: false, error: "Could not rename the project." });
  }
});

/** GET /v1/sketch/projects/:id/file — the gzip JSON, owner only. */
projectsRouter.get("/:id/file", async (req: AuthedRequest, res) => {
  try {
    const row = await prisma.sketchProject.findFirst({
      where: { id: String(req.params.id), userId: req.auth!.user.id },
    });
    if (!row) {
      res.status(404).json({ ok: false, error: "Project not found." });
      return;
    }
    const bytes = await readObject(row.fileKey);
    res.setHeader("Content-Type", "application/gzip");
    res.setHeader("Cache-Control", "private, no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.send(bytes);
  } catch (e) {
    console.error("[sketch/projects/file]", e);
    res.status(500).json({ ok: false, error: "Could not open the project file." });
  }
});

/** DELETE /v1/sketch/projects/:id */
projectsRouter.delete("/:id", async (req: AuthedRequest, res) => {
  try {
    const row = await prisma.sketchProject.findFirst({
      where: { id: String(req.params.id), userId: req.auth!.user.id },
    });
    if (!row) {
      res.status(404).json({ ok: false, error: "Project not found." });
      return;
    }
    await prisma.sketchProject.delete({ where: { id: row.id } });
    dropObjects([row.fileKey, row.thumbKey]);
    res.json({ ok: true });
  } catch (e) {
    console.error("[sketch/projects/delete]", e);
    res.status(500).json({ ok: false, error: "Could not delete the project." });
  }
});

export default projectsRouter;
