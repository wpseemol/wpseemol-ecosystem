import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { randomBytes } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  uploadKindMeta,
  type UploadKind,
} from "@/lib/upload-kinds";
import { isAllowedImageMime } from "@/lib/validate-image";

export type StoredObject = {
  key: string;
  url: string;
  bucket: string;
  kind: UploadKind;
  folder: string;
};

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

function env(name: string): string | undefined {
  const v = process.env[name]?.trim();
  return v || undefined;
}

function required(name: string): string {
  const v = env(name);
  if (!v) {
    throw new Error(
      `${name} is missing — configure object storage in .env.dev / .env.pro`,
    );
  }
  return v;
}

/** `local` = disk (dev). `s3` = MinIO / Cloudflare R2. */
export function storageDriver(): "local" | "s3" {
  const d = (env("STORAGE_DRIVER") || "").toLowerCase();
  if (d === "local" || d === "s3") return d;
  if (
    env("S3_ENDPOINT") &&
    env("S3_ACCESS_KEY_ID") &&
    env("S3_SECRET_ACCESS_KEY") &&
    env("S3_BUCKET") &&
    env("S3_PUBLIC_URL")
  ) {
    return "s3";
  }
  return "local";
}

export function storageConfigured(): boolean {
  if (storageDriver() === "local") return true;
  return Boolean(
    env("S3_ENDPOINT") &&
      env("S3_ACCESS_KEY_ID") &&
      env("S3_SECRET_ACCESS_KEY") &&
      env("S3_BUCKET") &&
      env("S3_PUBLIC_URL"),
  );
}

let client: S3Client | null = null;
let clientCacheKey = "";

export function getS3Client(): S3Client {
  const endpoint = required("S3_ENDPOINT");
  const region = env("S3_REGION") || "auto";
  const accessKeyId = required("S3_ACCESS_KEY_ID");
  const secretAccessKey = required("S3_SECRET_ACCESS_KEY");
  const forcePathStyle =
    env("S3_FORCE_PATH_STYLE") === "true" ||
    env("S3_FORCE_PATH_STYLE") === "1" ||
    endpoint.includes("localhost") ||
    endpoint.includes("127.0.0.1");

  const nextKey = `${endpoint}|${region}|${forcePathStyle}|${accessKeyId}|${secretAccessKey}`;
  if (client && clientCacheKey === nextKey) return client;

  // R2 rejects optional AWS SDK v3 flexible checksums with 403 AccessDenied
  client = new S3Client({
    region,
    endpoint,
    forcePathStyle,
    credentials: {
      accessKeyId,
      secretAccessKey,
    },
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
  });
  clientCacheKey = nextKey;

  return client;
}

export function storageSummary(): string {
  if (storageDriver() === "local") {
    const base =
      env("UPLOAD_PUBLIC_BASE") ||
      `${(env("API_PUBLIC_URL") || `http://localhost:${env("PORT") || "4000"}`).replace(/\/+$/, "")}/media`;
    return `local -> ${uploadsDir()} (${base})`;
  }
  return `s3 -> bucket="${env("S3_BUCKET") || "(unset)"}" public="${env("S3_PUBLIC_URL") || "(unset)"}"`;
}

export function uploadsDir(): string {
  return resolve(ROOT, env("UPLOAD_DIR") || "uploads");
}

export function publicObjectUrl(key: string): string {
  const clean = key.replace(/^\/+/, "");

  if (storageDriver() === "local") {
    // Prefer uploads Docker CDN (http://localhost:9000) when set
    const dedicated = env("UPLOAD_PUBLIC_BASE");
    if (dedicated) {
      return `${dedicated.replace(/\/+$/, "")}/${clean}`;
    }
    const base = (
      env("API_PUBLIC_URL") ||
      `http://localhost:${env("PORT") || "4000"}`
    ).replace(/\/+$/, "");
    return `${base}/media/${clean}`;
  }

  const base = required("S3_PUBLIC_URL").replace(/\/+$/, "");
  return `${base}/${clean}`;
}

/**
 * R2 object tokens often cannot HeadBucket / CreateBucket.
 * Bucket must already exist in Cloudflare — we only return its name.
 */
export async function ensureBucket(): Promise<string> {
  return required("S3_BUCKET");
}

export function assertImageMime(mime: string) {
  if (!isAllowedImageMime(mime)) {
    throw new Error("Only JPEG, PNG, WebP, or GIF images are allowed.");
  }
}

function extForMime(mime: string): string {
  if (mime === "application/gzip") return "json.gz";
  if (mime === "image/png") return "png";
  if (mime === "image/webp") return "webp";
  if (mime === "image/gif") return "gif";
  return "jpg";
}

/**
 * Build object key: `<folder>/<slug>-<timestamp>-<rand>.<ext>`
 * e.g. user-images/seemol-1734567890123-a1b2c3d4e5f60708.jpg
 *
 * Only the named folder (user-images, blog-images, ...) — no random per-user
 * sub-folders. The full URL is stored in the database, so ownership is tracked there.
 */
export function buildObjectKey(opts: {
  kind: UploadKind;
  mime: string;
  /** Readable filename prefix (sanitized), e.g. username or post slug */
  slug?: string;
}): string {
  const { folder } = uploadKindMeta(opts.kind);
  const ext = extForMime(opts.mime);
  const id = randomBytes(8).toString("hex");
  const slug =
    (opts.slug || "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 40) || folder.replace(/s$/, "");
  return `${folder}/${slug}-${Date.now()}-${id}.${ext}`;
}

/** @deprecated use buildObjectKey({ kind: "user-images", ... }) */
export function avatarObjectKey(mime: string, slug?: string): string {
  return buildObjectKey({ kind: "user-images", mime, slug });
}

export async function uploadObject(opts: {
  key: string;
  body: Buffer;
  contentType: string;
  kind: UploadKind;
}): Promise<StoredObject> {
  const folder = uploadKindMeta(opts.kind).folder;

  if (storageDriver() === "local") {
    const abs = join(uploadsDir(), opts.key);
    await mkdir(dirname(abs), { recursive: true });
    await writeFile(abs, opts.body);
    return {
      key: opts.key,
      bucket: "local",
      url: publicObjectUrl(opts.key),
      kind: opts.kind,
      folder,
    };
  }

  const bucket = await ensureBucket();
  const s3 = getS3Client();

  await s3.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: opts.key,
      Body: opts.body,
      ContentType: opts.contentType,
      CacheControl: "public, max-age=31536000, immutable",
    }),
  );

  return {
    key: opts.key,
    bucket,
    url: publicObjectUrl(opts.key),
    kind: opts.kind,
    folder,
  };
}

/** Read an object's bytes (private files streamed through the API, e.g. sketch projects). */
export async function readObject(key: string): Promise<Buffer> {
  const clean = key.replace(/^\/+/, "");
  if (!clean || clean.includes("..")) throw new Error("Invalid object key.");

  if (storageDriver() === "local") {
    return readFile(join(uploadsDir(), clean));
  }

  const out = await getS3Client().send(
    new GetObjectCommand({ Bucket: await ensureBucket(), Key: clean }),
  );
  if (!out.Body) throw new Error("Empty object.");
  return Buffer.from(await out.Body.transformToByteArray());
}

/** Best-effort delete; a missing object is not an error. */
export async function deleteObject(key: string): Promise<void> {
  const clean = key.replace(/^\/+/, "");
  if (!clean || clean.includes("..")) return;

  if (storageDriver() === "local") {
    await rm(join(uploadsDir(), clean), { force: true });
    return;
  }

  await getS3Client().send(
    new DeleteObjectCommand({ Bucket: await ensureBucket(), Key: clean }),
  );
}

export function formatStorageError(err: unknown): {
  status: number;
  message: string;
  code?: string;
} {
  if (err && typeof err === "object") {
    const s3Err = err as {
      name?: string;
      Code?: string;
      message?: string;
      $metadata?: { httpStatusCode?: number };
    };
    const code = s3Err.Code || s3Err.name || "";
    const bucket = env("S3_BUCKET") || "S3_BUCKET";

    if (code === "AccessDenied" || s3Err.$metadata?.httpStatusCode === 403) {
      return {
        status: 502,
        code: code || "AccessDenied",
        message: `Object storage write denied (R2 AccessDenied). Ensure the Cloudflare R2 API token has "Object Read & Write" permission on bucket "${bucket}" (not Read-only) and matches S3_ACCESS_KEY_ID / S3_SECRET_ACCESS_KEY.`,
      };
    }
    if (code === "InvalidAccessKeyId" || code === "SignatureDoesNotMatch") {
      return {
        status: 502,
        code,
        message:
          "Object storage credentials rejected (check S3_ACCESS_KEY_ID and S3_SECRET_ACCESS_KEY).",
      };
    }
    if (code === "NoSuchBucket") {
      return {
        status: 502,
        code,
        message: `Object storage bucket "${bucket}" was not found (check S3_BUCKET and S3_ENDPOINT).`,
      };
    }
  }

  const message = err instanceof Error ? err.message : "Upload failed.";
  const status =
    /only jpeg|too large|not a valid|empty file|type does not match/i.test(
      message,
    )
      ? 400
      : 500;
  return { status, message };
}
