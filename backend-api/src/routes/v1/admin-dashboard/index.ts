import { Router } from "express";
import { requireAdmin } from "@/middleware/admin";
import { requireAppLevel } from "@/middleware/app-level";
import { requireAuth, type AuthedRequest } from "@/middleware/auth";
import { rateLimit } from "@/middleware/rate-limit";
import adsRouter from "@/routes/v1/admin-dashboard/ads";
import contactsRouter from "@/routes/v1/admin-dashboard/contacts";
import gamesRouter from "@/routes/v1/admin-dashboard/games";
import socialRouter from "@/routes/v1/admin-dashboard/social";
import statsRouter from "@/routes/v1/admin-dashboard/stats";
import usageRouter from "@/routes/v1/admin-dashboard/usage";
import usersRouter from "@/routes/v1/admin-dashboard/users";
import visitsRouter from "@/routes/v1/admin-dashboard/visits";

/**
 * /v1/admin-dashboard/* — the admin-dashboard project's API. Every route sits
 * behind the admin gate (admin app key + admin session + ADMIN_EMAILS).
 */
const router: Router = Router();

router.use(
  requireAppLevel("admin"),
  rateLimit({ name: "admin", windowMs: 60_000, max: 300 }),
  requireAuth,
  requireAdmin,
);

/** GET /v1/admin-dashboard/me — 200 only when the caller passes the admin gate. */
router.get("/me", (req: AuthedRequest, res) => {
  const u = req.auth!.user;
  res.json({ ok: true, admin: { id: u.id, email: u.email, name: u.name, image: u.image } });
});

router.use(statsRouter);
router.use(visitsRouter);
router.use(usageRouter);
router.use(usersRouter);
router.use(contactsRouter);
router.use(socialRouter);
router.use(adsRouter);
router.use(gamesRouter);

export default router;
