import { Router } from "express";
import { Prisma } from "@prisma/client";
import { prisma } from "@/db";
import { AD_ADVERTISERS } from "@/lib/ads";
import { rateLimit } from "@/middleware/rate-limit";

/** Shared across apps: the ad kit in every frontend reads its inventory here. */
const adsRouter: Router = Router();

const DEFAULT_LIMIT = 150;
const MAX_LIMIT = 300;

type AdRow = {
  id: string;
  advertiser: string;
  kind: string;
  design: string;
  format: string;
  label: string | null;
  headline: string;
  body: string;
  cta: string;
  url: string;
  mediaUrl: string | null;
};

function envInt(name: string, fallback: number, min: number, max: number): number {
  const n = Number(process.env[name]);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.floor(n))) : fallback;
}

/**
 * How frontends show ads: each unit swaps to a new ad after a random
 * `rotateMinMs`–`rotateMaxMs`; one page shows `perPageMin`–`perPageMax` ads in total.
 */
function adDisplaySettings() {
  const rotateMinMs = envInt("ADS_ROTATE_MIN_MS", 30_000, 10_000, 3_600_000);
  const rotateMaxMs = envInt("ADS_ROTATE_MAX_MS", 600_000, rotateMinMs, 3_600_000);
  const perPageMin = envInt("ADS_PER_PAGE_MIN", 1, 0, 12);
  const perPageMax = envInt("ADS_PER_PAGE_MAX", 7, Math.max(1, perPageMin), 12);
  return { rotateMinMs, rotateMaxMs, perPageMin, perPageMax };
}

/**
 * GET /v1/ads?exclude=<advertiser>&limit=
 * → `{ ads, display }` (display = rotation timing + per-page budget).
 * Random sample of active ads. `exclude` is the app's own product — an app
 * never advertises itself.
 */
adsRouter.get(
  "/",
  rateLimit({ name: "ads-feed", windowMs: 60_000, max: 30 }),
  async (req, res) => {
    try {
      const rawExclude = typeof req.query.exclude === "string" ? req.query.exclude : "";
      const exclude = (AD_ADVERTISERS as readonly string[]).includes(rawExclude)
        ? rawExclude
        : null;
      const rawLimit = Number(req.query.limit);
      const limit = Number.isFinite(rawLimit)
        ? Math.min(MAX_LIMIT, Math.max(1, Math.floor(rawLimit)))
        : DEFAULT_LIMIT;

      const ads = await prisma.$queryRaw<AdRow[]>`
        SELECT "id", "advertiser", "kind", "design", "format", "label", "headline", "body", "cta", "url", "mediaUrl"
        FROM "Ad"
        WHERE "active" = true
          AND ("expiresAt" IS NULL OR "expiresAt" > NOW())
        ${exclude ? Prisma.sql`AND "advertiser" <> ${exclude}` : Prisma.empty}
        ORDER BY random()
        LIMIT ${limit}
      `;

      res.setHeader("Cache-Control", "private, max-age=300");
      res.json({ ok: true, ads, display: adDisplaySettings() });
    } catch (err) {
      console.error("[ads GET]", err);
      res.status(500).json({ ok: false, error: "Could not load ads." });
    }
  },
);

export default adsRouter;
