import { Router } from "express";
import { prisma } from "@/db";
import { publicRedirects } from "@/lib/public-links";
import { storageConfigured, storageDriver } from "@/lib/storage";

/**
 * GET /v1/health — liveness + DB + migration check.
 * Includes a fresh timestamp each request (no-store) so reloads prove it's live.
 */
const healthRouter: Router = Router();

async function migrationStatus(): Promise<{
  applied: number;
  migrations: string[];
}> {
  const rows = await prisma.$queryRaw<Array<{ migration_name: string }>>`
    SELECT "migration_name"
    FROM "_prisma_migrations"
    WHERE "rolled_back_at" IS NULL
    ORDER BY "finished_at" ASC NULLS LAST, "migration_name" ASC
  `;
  return {
    applied: rows.length,
    migrations: rows.map((r) => r.migration_name),
  };
}

healthRouter.get("/", async (_req, res) => {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
  res.setHeader("Pragma", "no-cache");

  const time = new Date().toISOString();
  const redirects = publicRedirects();

  try {
    await prisma.$queryRaw`SELECT 1`;
    let migrations: { applied: number; migrations: string[] } | { error: string };
    try {
      migrations = await migrationStatus();
    } catch {
      migrations = {
        error: "no _prisma_migrations table — run npm run db:migrate:deploy",
      };
    }

    res.json({
      ok: true,
      service: "wpseemol-backend-api",
      version: "v1",
      db: "up",
      storage: {
        driver: storageDriver(),
        configured: storageConfigured(),
        ...(storageDriver() === "s3"
          ? {
              bucket: process.env.S3_BUCKET?.trim() || null,
              publicUrl: process.env.S3_PUBLIC_URL?.trim() || null,
            }
          : {}),
      },
      migrations,
      time,
      redirects,
    });
  } catch {
    res.status(503).json({
      ok: false,
      service: "wpseemol-backend-api",
      version: "v1",
      db: "down",
      time,
      redirects,
    });
  }
});

export default healthRouter;
