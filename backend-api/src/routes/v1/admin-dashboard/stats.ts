import { Router } from "express";
import { prisma } from "@/db";
import { adminEmails } from "@/lib/roles";

const router: Router = Router();

/** GET /v1/admin-dashboard/stats — counts for the dashboard overview + 14-day sign-ups. */
router.get("/stats", async (_req, res) => {
  try {
    const DAYS = 14;
    const since = new Date();
    since.setUTCHours(0, 0, 0, 0);
    since.setUTCDate(since.getUTCDate() - (DAYS - 1));
    const week = new Date(Date.now() - 7 * 24 * 3600 * 1000);

    const [
      users,
      admins,
      disabled,
      newUsers7d,
      posts,
      comments,
      contacts,
      contacts7d,
      ads,
      activeAds,
      places,
      games,
      recentSignups,
      recentContacts,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.user.count({ where: { email: { in: adminEmails(), mode: "insensitive" } } }),
      prisma.user.count({ where: { disabledAt: { not: null } } }),
      prisma.user.count({ where: { createdAt: { gte: week } } }),
      prisma.socialPost.count(),
      prisma.socialComment.count(),
      prisma.contactInquiry.count(),
      prisma.contactInquiry.count({ where: { createdAt: { gte: week } } }),
      prisma.ad.count(),
      prisma.ad.count({ where: { active: true } }),
      prisma.savedPlace.count(),
      prisma.game.count(),
      prisma.user.findMany({
        where: { createdAt: { gte: since } },
        select: { createdAt: true },
        take: 5000,
      }),
      prisma.contactInquiry.findMany({
        orderBy: { createdAt: "desc" },
        take: 5,
        select: { id: true, name: true, subject: true, createdAt: true },
      }),
    ]);

    const signups = Array.from({ length: DAYS }, (_, i) => {
      const d = new Date(since);
      d.setUTCDate(since.getUTCDate() + i);
      return { date: d.toISOString().slice(0, 10), count: 0 };
    });
    const byDate = new Map(signups.map((s) => [s.date, s]));
    for (const u of recentSignups) {
      const s = byDate.get(u.createdAt.toISOString().slice(0, 10));
      if (s) s.count += 1;
    }

    res.json({
      ok: true,
      stats: {
        users,
        admins,
        disabled,
        newUsers7d,
        posts,
        comments,
        contacts,
        contacts7d,
        ads,
        activeAds,
        places,
        games,
      },
      signups,
      recentContacts,
    });
  } catch (err) {
    console.error("[admin/stats]", err);
    res.status(500).json({ ok: false, error: "Could not load stats." });
  }
});

export default router;
