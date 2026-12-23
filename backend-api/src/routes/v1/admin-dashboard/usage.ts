import { Router } from "express";
import { databaseUsage, storageUsage, usageLimits } from "@/lib/usage";
import { rateLimit } from "@/middleware/rate-limit";

const router: Router = Router();

/** GET /v1/admin-dashboard/usage?fresh=1 — database + file storage size vs free-tier limits. */
router.get(
  "/usage",
  rateLimit({ name: "admin-usage", windowMs: 60_000, max: 20 }),
  async (req, res) => {
    try {
      const [db, storage] = await Promise.all([
        databaseUsage(),
        storageUsage(req.query.fresh === "1"),
      ]);
      res.json({ ok: true, limits: usageLimits(), db, storage });
    } catch (err) {
      console.error("[admin/usage]", err);
      res.status(500).json({ ok: false, error: "Could not measure usage." });
    }
  },
);

export default router;
