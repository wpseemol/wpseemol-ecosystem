import { Router } from "express";
import { prisma } from "@/db";
import { publicRedirects } from "@/lib/public-links";

/**
 * GET /v1/health — liveness + DB check.
 * Includes a fresh timestamp each request (no-store) so reloads prove it's live.
 */
const healthRouter: Router = Router();

healthRouter.get("/", async (_req, res) => {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
  res.setHeader("Pragma", "no-cache");

  const time = new Date().toISOString();
  const redirects = publicRedirects();

  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({
      ok: true,
      service: "wpseemol-backend-api",
      version: "v1",
      db: "up",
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
