import { Router } from "express";
import { prisma } from "@/db";

/**
 * GET /v1/health — liveness + DB check.
 */
const healthRouter: Router = Router();

healthRouter.get("/", async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({
      ok: true,
      service: "wpseemol-backend-api",
      version: "v1",
      db: "up",
    });
  } catch {
    res.status(503).json({
      ok: false,
      service: "wpseemol-backend-api",
      version: "v1",
      db: "down",
    });
  }
});

export default healthRouter;
