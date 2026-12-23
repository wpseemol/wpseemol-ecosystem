import { ListObjectsV2Command } from "@aws-sdk/client-s3";
import { readdir, stat } from "node:fs/promises";
import { join } from "node:path";
import { prisma } from "@/db";
import { getS3Client, storageDriver, uploadsDir } from "@/lib/storage";

const MB = 1024 * 1024;

function envMb(name: string, fallback: number): number {
  const n = Number(process.env[name]);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

/**
 * Free-tier ceilings shown as progress bars. Override per plan:
 * USAGE_DB_LIMIT_MB (Prisma Postgres / Neon free ≈ 500 MB),
 * USAGE_STORAGE_LIMIT_MB (Cloudflare R2 free = 10 GB).
 */
export function usageLimits() {
  return {
    dbBytes: envMb("USAGE_DB_LIMIT_MB", 500) * MB,
    storageBytes: envMb("USAGE_STORAGE_LIMIT_MB", 10 * 1024) * MB,
  };
}

export type DbUsage = {
  bytes: number | null;
  tables: { name: string; bytes: number; rows: number }[];
  error?: string;
};

export async function databaseUsage(): Promise<DbUsage> {
  try {
    const [size] = await prisma.$queryRaw<{ bytes: bigint }[]>`
      SELECT pg_database_size(current_database())::bigint AS bytes`;
    const tables = await prisma.$queryRaw<{ name: string; bytes: bigint; rows: bigint }[]>`
      SELECT relname AS name,
             pg_total_relation_size(relid)::bigint AS bytes,
             n_live_tup::bigint AS rows
      FROM pg_stat_user_tables
      ORDER BY pg_total_relation_size(relid) DESC
      LIMIT 25`;
    return {
      bytes: Number(size?.bytes ?? 0),
      tables: tables.map((t) => ({ name: t.name, bytes: Number(t.bytes), rows: Number(t.rows) })),
    };
  } catch (err) {
    console.error("[usage/db]", err);
    return { bytes: null, tables: [], error: "Database size is not available on this plan." };
  }
}

export type StorageUsage = {
  driver: "local" | "s3";
  bytes: number;
  objects: number;
  folders: { name: string; bytes: number; objects: number }[];
  truncated: boolean;
  error?: string;
};

const MAX_OBJECTS = 200_000;

function addTo(
  folders: Map<string, { bytes: number; objects: number }>,
  key: string,
  size: number,
) {
  const name = key.includes("/") ? key.split("/")[0] : "(root)";
  const f = folders.get(name) ?? { bytes: 0, objects: 0 };
  f.bytes += size;
  f.objects += 1;
  folders.set(name, f);
}

async function walkLocal(
  dir: string,
  rel: string,
  folders: Map<string, { bytes: number; objects: number }>,
  count: { n: number },
) {
  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const e of entries) {
    if (count.n >= MAX_OBJECTS) return;
    const full = join(dir, e.name);
    const key = rel ? `${rel}/${e.name}` : e.name;
    if (e.isDirectory()) await walkLocal(full, key, folders, count);
    else if (e.isFile()) {
      const s = await stat(full);
      addTo(folders, key, s.size);
      count.n += 1;
    }
  }
}

async function measureStorage(): Promise<StorageUsage> {
  const driver = storageDriver();
  const folders = new Map<string, { bytes: number; objects: number }>();
  let truncated = false;

  if (driver === "local") {
    const count = { n: 0 };
    await walkLocal(uploadsDir(), "", folders, count);
    truncated = count.n >= MAX_OBJECTS;
  } else {
    const s3 = getS3Client();
    const Bucket = process.env.S3_BUCKET?.trim() || "";
    let ContinuationToken: string | undefined;
    let n = 0;
    do {
      const page = await s3.send(new ListObjectsV2Command({ Bucket, ContinuationToken }));
      for (const o of page.Contents ?? []) {
        if (o.Key) addTo(folders, o.Key, o.Size ?? 0);
        n += 1;
      }
      ContinuationToken = page.IsTruncated ? page.NextContinuationToken : undefined;
      if (n >= MAX_OBJECTS) {
        truncated = Boolean(ContinuationToken);
        break;
      }
    } while (ContinuationToken);
  }

  const list = [...folders.entries()]
    .map(([name, f]) => ({ name, ...f }))
    .sort((a, b) => b.bytes - a.bytes);
  return {
    driver,
    bytes: list.reduce((s, f) => s + f.bytes, 0),
    objects: list.reduce((s, f) => s + f.objects, 0),
    folders: list,
    truncated,
  };
}

let storageCache: { at: number; value: StorageUsage } | null = null;

/** Listing a bucket costs API calls (R2 class-A ops) — cached for 10 minutes. */
export async function storageUsage(fresh = false): Promise<StorageUsage & { measuredAt: string }> {
  const now = Date.now();
  if (!fresh && storageCache && now - storageCache.at < 10 * 60 * 1000) {
    return { ...storageCache.value, measuredAt: new Date(storageCache.at).toISOString() };
  }
  try {
    const value = await measureStorage();
    storageCache = { at: now, value };
    return { ...value, measuredAt: new Date(now).toISOString() };
  } catch (err) {
    console.error("[usage/storage]", err);
    return {
      driver: storageDriver(),
      bytes: 0,
      objects: 0,
      folders: [],
      truncated: false,
      error: "Could not list stored files.",
      measuredAt: new Date(now).toISOString(),
    };
  }
}
