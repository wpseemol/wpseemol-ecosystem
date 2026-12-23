import { Router } from "express";
import { z } from "zod";
import { prisma } from "@/db";
import { AD_ADVERTISERS, AD_DESIGNS, AD_FORMATS, AD_KINDS, adInputSchema } from "@/lib/ads";
import { cleanText, rejectBadId } from "@/lib/validation";
import { rateLimit } from "@/middleware/rate-limit";
import type { AuthedRequest } from "@/middleware/auth";
import { paramId } from "@/routes/v1/admin-dashboard/params";
import { runUpload } from "@/routes/v1/uploads";

const router: Router = Router();
router.param("id", rejectBadId);

/** Page sizes the dashboard offers (list / grid). */
const PAGE_SIZES = [12, 24, 48, 96] as const;
const DEFAULT_PAGE_SIZE = 24;

/** GET /v1/admin-dashboard/ads?q=&advertiser=&format=&page=&pageSize=12|24|48|96 */
router.get("/ads", async (req, res) => {
  try {
    const q = cleanText(typeof req.query.q === "string" ? req.query.q : "").slice(0, 100);
    const rawAdvertiser =
      typeof req.query.advertiser === "string" ? req.query.advertiser : "";
    const advertiser = (AD_ADVERTISERS as readonly string[]).includes(rawAdvertiser)
      ? rawAdvertiser
      : undefined;
    const rawFormat = typeof req.query.format === "string" ? req.query.format : "";
    const format = (AD_FORMATS as readonly string[]).includes(rawFormat) ? rawFormat : undefined;
    const page = Math.min(10_000, Math.max(1, Math.floor(Number(req.query.page)) || 1));
    const askedSize = Number(req.query.pageSize);
    const pageSize = (PAGE_SIZES as readonly number[]).includes(askedSize) ? askedSize : DEFAULT_PAGE_SIZE;

    const where = {
      ...(advertiser ? { advertiser } : {}),
      ...(format ? { format } : {}),
      ...(q
        ? {
            OR: [
              { headline: { contains: q, mode: "insensitive" as const } },
              { body: { contains: q, mode: "insensitive" as const } },
              { cta: { contains: q, mode: "insensitive" as const } },
            ],
          }
        : {}),
    };

    const [ads, total, active, byAdvertiser, byFormat] = await Promise.all([
      prisma.ad.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      prisma.ad.count({ where }),
      prisma.ad.count({ where: { active: true } }),
      prisma.ad.groupBy({ by: ["advertiser"], _count: { _all: true } }),
      prisma.ad.groupBy({ by: ["format"], _count: { _all: true } }),
    ]);

    res.json({
      ok: true,
      ads,
      total,
      page,
      pageSize,
      pageSizes: PAGE_SIZES,
      activeTotal: active,
      byAdvertiser: Object.fromEntries(
        byAdvertiser.map((r) => [r.advertiser, r._count._all]),
      ),
      byFormat: Object.fromEntries(byFormat.map((r) => [r.format, r._count._all])),
      options: { advertisers: AD_ADVERTISERS, kinds: AD_KINDS, designs: AD_DESIGNS, formats: AD_FORMATS },
    });
  } catch (err) {
    console.error("[admin/ads]", err);
    res.status(500).json({ ok: false, error: "Could not list ads." });
  }
});

/** POST /v1/admin-dashboard/ads/image — multipart `file` → ad-images folder → { url } */
router.post(
  "/ads/image",
  rateLimit({ name: "admin-ads-image", windowMs: 10 * 60_000, max: 60 }),
  (req: AuthedRequest, res) => {
    runUpload(req, res, "ad-images");
  },
);

/** POST /v1/admin-dashboard/ads */
router.post(
  "/ads",
  rateLimit({ name: "admin-ads-create", windowMs: 10 * 60_000, max: 120 }),
  async (req, res) => {
    const parsed = adInputSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        ok: false,
        error: parsed.error.issues[0]?.message || "Invalid ad.",
      });
      return;
    }
    try {
      const ad = await prisma.ad.create({ data: parsed.data });
      res.status(201).json({ ok: true, ad });
    } catch (err) {
      console.error("[admin/ads POST]", err);
      res.status(500).json({ ok: false, error: "Could not create ad." });
    }
  },
);

/** PATCH /v1/admin-dashboard/ads/:id — { active } */
router.patch("/ads/:id", async (req, res) => {
  const parsed = z.object({ active: z.boolean() }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: "Send { active: boolean }." });
    return;
  }
  try {
    const id = paramId(req.params.id);
    const { count } = await prisma.ad.updateMany({ where: { id }, data: { active: parsed.data.active } });
    if (!count) {
      res.status(404).json({ ok: false, error: "Ad not found." });
      return;
    }
    const ad = await prisma.ad.findUnique({ where: { id } });
    res.json({ ok: true, ad });
  } catch (err) {
    console.error("[admin/ads PATCH]", err);
    res.status(500).json({ ok: false, error: "Could not update ad." });
  }
});

/** DELETE /v1/admin-dashboard/ads/:id */
router.delete("/ads/:id", async (req, res) => {
  try {
    const { count } = await prisma.ad.deleteMany({ where: { id: paramId(req.params.id) } });
    if (!count) {
      res.status(404).json({ ok: false, error: "Ad not found." });
      return;
    }
    res.json({ ok: true });
  } catch (err) {
    console.error("[admin/ads DELETE]", err);
    res.status(500).json({ ok: false, error: "Could not delete ad." });
  }
});

export default router;
