import {
  CreateBucketCommand,
  HeadBucketCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { randomBytes } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export type StoredObject = {
  key: string;
  url: string;
  bucket: string;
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
  // Auto: use S3 when credentials exist, else local disk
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

export function getS3Client(): S3Client {
  if (client) return client;

  const endpoint = required("S3_ENDPOINT");
  const forcePathStyle =
    env("S3_FORCE_PATH_STYLE") === "true" ||
    env("S3_FORCE_PATH_STYLE") === "1" ||
    endpoint.includes("localhost") ||
    endpoint.includes("127.0.0.1");

  client = new S3Client({
    region: env("S3_REGION") || "auto",
    endpoint,
    forcePathStyle,
    credentials: {
      accessKeyId: required("S3_ACCESS_KEY_ID"),
      secretAccessKey: required("S3_SECRET_ACCESS_KEY"),
    },
  });

  return client;
}

export function uploadsDir(): string {
  return resolve(ROOT, env("UPLOAD_DIR") || "uploads");
}

export function publicObjectUrl(key: string): string {
  if (storageDriver() === "local") {
    const base = (
      env("API_PUBLIC_URL") ||
      `http://localhost:${env("PORT") || "4000"}`
    ).replace(/\/+$/, "");
    return `${base}/media/${key.replace(/^\/+/, "")}`;
  }
  const base = required("S3_PUBLIC_URL").replace(/\/+$/, "");
  return `${base}/${key.replace(/^\/+/, "")}`;
}

export async function ensureBucket(): Promise<string> {
  const bucket = required("S3_BUCKET");
  const s3 = getS3Client();
  try {
    await s3.send(new HeadBucketCommand({ Bucket: bucket }));
  } catch {
    try {
      await s3.send(new CreateBucketCommand({ Bucket: bucket }));
    } catch (err) {
      console.warn("[storage] ensureBucket:", err);
    }
  }
  return bucket;
}

const ALLOWED = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);

export function assertImageMime(mime: string) {
  if (!ALLOWED.has(mime)) {
    throw new Error("Only JPEG, PNG, WebP, or GIF images are allowed.");
  }
}

export function avatarObjectKey(userId: string, mime: string): string {
  const ext =
    mime === "image/png"
      ? "png"
      : mime === "image/webp"
        ? "webp"
        : mime === "image/gif"
          ? "gif"
          : "jpg";
  const id = randomBytes(8).toString("hex");
  return `avatars/${userId}/${Date.now()}-${id}.${ext}`;
}

export async function uploadObject(opts: {
  key: string;
  body: Buffer;
  contentType: string;
}): Promise<StoredObject> {
  if (storageDriver() === "local") {
    const abs = join(uploadsDir(), opts.key);
    await mkdir(dirname(abs), { recursive: true });
    await writeFile(abs, opts.body);
    return {
      key: opts.key,
      bucket: "local",
      url: publicObjectUrl(opts.key),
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
  };
}
