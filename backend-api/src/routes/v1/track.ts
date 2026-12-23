import { createHash } from "node:crypto";
import { Router, type Request } from "express";
import { z } from "zod";
import { prisma } from "@/db";
import { rateLimit } from "@/middleware/rate-limit";

/** Apps that report page views (admin-dashboard does not). */
export const TRACKED_APPS = [
  "wpseemol",
  "locate",
  "tictactoe",
  "social",
  "photoshop",
  "sudoku",
] as const;

const BOT_RE = /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|telegram|headless|lighthouse/i;

const trackSchema = z.object({
  app: z.enum(TRACKED_APPS),
  path: z
    .string()
    .max(500)
    .transform((p) => normalizePath(p)),
});

/** `/places?x=1#top` → `/places`; ids and long tails trimmed so paths group. */
function normalizePath(raw: string): string {
  let p = raw.split(/[?#]/)[0] || "/";
  if (!p.startsWith("/")) p = `/${p}`;
  p = p
    .replace(/[^\w\-./~%@]/g, "")
    .replace(/\/{2,}/g, "/")
    .split("/")
    .map((seg) => (/^[a-z0-9]{20,}$/i.test(seg) || /^\d+$/.test(seg) ? ":id" : seg))
    .join("/");
  if (p.length > 1) p = p.replace(/\/+$/, "");
  return p.slice(0, 160) || "/";
}

function clientIp(req: Request): string {
  const forwarded = req.header("x-forwarded-for");
  return (forwarded ? forwarded.split(",")[0]?.trim() : "") || req.socket.remoteAddress || "";
}

/**
 * Visitor country from the edge in front of the API (Vercel / Cloudflare set
 * these from the client IP). Only the 2-letter code is kept; "ZZ" = unknown
 * (local dev, Tor, anonymous proxies).
 */
function visitorCountry(req: Request): string {
  const raw = (req.header("x-vercel-ip-country") || req.header("cf-ipcountry") || "").trim().toUpperCase();
  return /^[A-Z]{2}$/.test(raw) && raw !== "XX" && raw !== "T1" ? raw : "ZZ";
}

/** Salted one-way hash — the raw IP / browser string is never stored. */
function visitorHash(req: Request, day: string): string {
  const salt = process.env.AUTH_SECRET || "wpseemol-visits";
  return createHash("sha256")
    .update(`${salt}|${day}|${clientIp(req)}|${req.header("user-agent") || ""}`)
    .digest("hex")
    .slice(0, 32);
}

let lastPrune = 0;
async function pruneOldRows() {
  const now = Date.now();
  if (now - lastPrune < 6 * 3600 * 1000) return;
  lastPrune = now;
  const day = 24 * 3600 * 1000;
  await prisma.siteVisitor.deleteMany({ where: { day: { lt: new Date(now - 35 * day) } } });
  await prisma.siteVisitPath.deleteMany({ where: { day: { lt: new Date(now - 120 * day) } } });
  await prisma.siteVisitCountry.deleteMany({ where: { day: { lt: new Date(now - 400 * day) } } });
}

const trackRouter: Router = Router();

/**
 * POST /v1/track { app, path } — one page view. Frontends call it on load and
 * on every route change (production only). Always answers 204.
 */
trackRouter.post(
  "/",
  rateLimit({ name: "track", windowMs: 60_000, max: 120 }),
  async (req, res) => {
    const parsed = trackSchema.safeParse(req.body);
    if (!parsed.success || BOT_RE.test(req.header("user-agent") || "")) {
      res.status(204).end();
      return;
    }
    const { app, path } = parsed.data;
    const country = visitorCountry(req);
    const dayStr = new Date().toISOString().slice(0, 10);
    const day = new Date(`${dayStr}T00:00:00.000Z`);

    try {
      const added = await prisma.siteVisitor.createMany({
        data: [{ app, day, hash: visitorHash(req, dayStr) }],
        skipDuplicates: true,
      });
      await prisma.$transaction([
        prisma.siteVisitDay.upsert({
          where: { app_day: { app, day } },
          create: { app, day, views: 1, visitors: added.count },
          update: { views: { increment: 1 }, visitors: { increment: added.count } },
        }),
        prisma.siteVisitPath.upsert({
          where: { app_day_path: { app, day, path } },
          create: { app, day, path, views: 1 },
          update: { views: { increment: 1 } },
        }),
        prisma.siteVisitCountry.upsert({
          where: { app_day_country: { app, day, country } },
          create: { app, day, country, views: 1, visitors: added.count },
          update: { views: { increment: 1 }, visitors: { increment: added.count } },
        }),
      ]);
      void pruneOldRows().catch(() => {});
    } catch (err) {
      console.error("[track]", err);
    }
    res.status(204).end();
  },
);

export default trackRouter;
