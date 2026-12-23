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
  label: string | null;
  headline: string;
  body: string;
  cta: string;
  url: string;
  mediaUrl: string | null;
};

/**
 * GET /v1/ads?exclude=<advertiser>&limit=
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
        SELECT "id", "advertiser", "kind", "design", "label", "headline", "body", "cta", "url", "mediaUrl"
        FROM "Ad"
        WHERE "active" = true
        ${exclude ? Prisma.sql`AND "advertiser" <> ${exclude}` : Prisma.empty}
        ORDER BY random()
        LIMIT ${limit}
      `;

      res.setHeader("Cache-Control", "private, max-age=300");
      res.json({ ok: true, ads });
    } catch (err) {
      console.error("[ads GET]", err);
      res.status(500).json({ ok: false, error: "Could not load ads." });
    }
  },
);

export default adsRouter;
