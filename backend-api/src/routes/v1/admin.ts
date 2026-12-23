import { Router } from "express";
import { z } from "zod";
import { prisma } from "@/db";
import { AD_ADVERTISERS, AD_DESIGNS, AD_KINDS, adInputSchema } from "@/lib/ads";
import { requireAdmin } from "@/middleware/admin";
import { requireAppLevel } from "@/middleware/app-level";
import { requireAuth, type AuthedRequest } from "@/middleware/auth";
import { adminEmails, isAdminEmail } from "@/lib/roles";
import { rateLimit } from "@/middleware/rate-limit";
import { cleanText, ID_RE, rejectBadId } from "@/lib/validation";
import { databaseUsage, storageUsage, usageLimits } from "@/lib/usage";
import { TRACKED_APPS } from "@/routes/v1/track";

const adminRouter: Router = Router();

function paramId(value: string | string[]): string {
  return Array.isArray(value) ? value[0] : value;
}

adminRouter.use(
  requireAppLevel("admin"),
  rateLimit({ name: "admin", windowMs: 60_000, max: 300 }),
  requireAuth,
  requireAdmin,
);
adminRouter.param("id", rejectBadId);

/** Admin access comes from ADMIN_EMAILS only, so the only user switch is disable. */
const patchUserSchema = z.object({ disabled: z.boolean() }).strict();

/** GET /v1/admin/me — 200 only when the caller passes the admin gate. */
adminRouter.get("/me", (req: AuthedRequest, res) => {
  const u = req.auth!.user;
  res.json({ ok: true, admin: { id: u.id, email: u.email, name: u.name, image: u.image } });
});

/** GET /v1/admin/users?q=&role= */
adminRouter.get("/users", async (req, res) => {
  try {
    const q = cleanText(typeof req.query.q === "string" ? req.query.q : "").slice(0, 100);
    const roleRaw =
      typeof req.query.role === "string" ? req.query.role.trim() : "";
    const role =
      roleRaw === "user" || roleRaw === "admin" ? roleRaw : undefined;

    const admins = adminEmails();
    const users = await prisma.user.findMany({
      where: {
        ...(role === "admin" ? { email: { in: admins, mode: "insensitive" } } : {}),
        ...(role === "user" ? { NOT: { email: { in: admins, mode: "insensitive" } } } : {}),
        ...(q
          ? {
              OR: [
                { email: { contains: q, mode: "insensitive" } },
                { name: { contains: q, mode: "insensitive" } },
                { username: { contains: q, mode: "insensitive" } },
              ],
            }
          : {}),
      },
      orderBy: { createdAt: "desc" },
      take: 100,
      select: {
        id: true,
        email: true,
        name: true,
        username: true,
        role: true,
        disabledAt: true,
        createdAt: true,
        imageUrl: true,
        googleImageUrl: true,
        _count: { select: { socialPosts: true, sessions: true } },
      },
    });

    res.json({
      ok: true,
      users: users.map((u) => ({
        id: u.id,
        email: u.email,
        name: u.name,
        username: u.username,
        role: isAdminEmail(u.email) ? "admin" : "user",
        disabledAt: u.disabledAt,
        createdAt: u.createdAt,
        image: u.imageUrl || u.googleImageUrl || null,
        postCount: u._count.socialPosts,
        sessionCount: u._count.sessions,
      })),
    });
  } catch (err) {
    console.error("[admin/users]", err);
    res.status(500).json({ ok: false, error: "Could not list users." });
  }
});

/** PATCH /v1/admin/users/:id — disable / enable */
adminRouter.patch("/users/:id", async (req: AuthedRequest, res) => {
  try {
    const parsed = patchUserSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ ok: false, error: "Invalid payload." });
      return;
    }
    const id = paramId(req.params.id);
    if (id === req.auth!.user.id && parsed.data.disabled === true) {
      res.status(400).json({ ok: false, error: "Cannot disable yourself." });
      return;
    }
    const target = await prisma.user.findUnique({ where: { id }, select: { email: true } });
    if (!target) {
      res.status(404).json({ ok: false, error: "User not found." });
      return;
    }
    if (parsed.data.disabled && isAdminEmail(target.email)) {
      res.status(400).json({ ok: false, error: "Remove this email from ADMIN_EMAILS before disabling it." });
      return;
    }

    const user = await prisma.user.update({
      where: { id },
      data: { disabledAt: parsed.data.disabled ? new Date() : null },
      select: {
        id: true,
        email: true,
        name: true,
        username: true,
        role: true,
        disabledAt: true,
        createdAt: true,
      },
    });

    if (parsed.data.disabled === true) {
      await prisma.session.updateMany({
        where: { userId: id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }

    res.json({ ok: true, user });
  } catch (err) {
    console.error("[admin/users PATCH]", err);
    res.status(500).json({ ok: false, error: "Could not update user." });
  }
});

/** GET /v1/admin/stats — counts for the dashboard overview + 14-day sign-ups. */
adminRouter.get("/stats", async (_req, res) => {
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

/** GET /v1/admin/usage?fresh=1 — database + file storage size vs free-tier limits. */
adminRouter.get(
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

/** GET /v1/admin/visits?days=7|30|90 — visitors + page views per app. */
adminRouter.get("/visits", async (req, res) => {
  try {
    const days = [7, 30, 90].includes(Number(req.query.days)) ? Number(req.query.days) : 30;
    const since = new Date();
    since.setUTCHours(0, 0, 0, 0);
    since.setUTCDate(since.getUTCDate() - (days - 1));
    const today = new Date().toISOString().slice(0, 10);

    const [rows, paths, countryRows] = await Promise.all([
      prisma.siteVisitDay.findMany({ where: { day: { gte: since } } }),
      prisma.siteVisitPath.groupBy({
        by: ["app", "path"],
        where: { day: { gte: since } },
        _sum: { views: true },
        orderBy: { _sum: { views: "desc" } },
        take: 15,
      }),
      prisma.siteVisitCountry.groupBy({
        by: ["country", "app"],
        where: { day: { gte: since } },
        _sum: { views: true, visitors: true },
      }),
    ]);

    const byCountry = new Map<string, { country: string; views: number; visitors: number; apps: Record<string, number> }>();
    for (const r of countryRows) {
      const c = byCountry.get(r.country) ?? { country: r.country, views: 0, visitors: 0, apps: {} };
      c.views += r._sum.views ?? 0;
      c.visitors += r._sum.visitors ?? 0;
      c.apps[r.app] = (c.apps[r.app] ?? 0) + (r._sum.visitors ?? 0);
      byCountry.set(r.country, c);
    }
    const countries = [...byCountry.values()].sort((a, b) => b.visitors - a.visitors || b.views - a.views).slice(0, 60);

    const series = Array.from({ length: days }, (_, i) => {
      const d = new Date(since);
      d.setUTCDate(since.getUTCDate() + i);
      return { date: d.toISOString().slice(0, 10), views: 0, visitors: 0 };
    });
    const byDate = new Map(series.map((s) => [s.date, s]));
    const apps = Object.fromEntries(
      TRACKED_APPS.map((a) => [a, { views: 0, visitors: 0, todayViews: 0, todayVisitors: 0 }]),
    ) as Record<string, { views: number; visitors: number; todayViews: number; todayVisitors: number }>;

    for (const r of rows) {
      const date = r.day.toISOString().slice(0, 10);
      const point = byDate.get(date);
      if (point) {
        point.views += r.views;
        point.visitors += r.visitors;
      }
      const a = (apps[r.app] ??= { views: 0, visitors: 0, todayViews: 0, todayVisitors: 0 });
      a.views += r.views;
      a.visitors += r.visitors;
      if (date === today) {
        a.todayViews += r.views;
        a.todayVisitors += r.visitors;
      }
    }

    res.json({
      ok: true,
      days,
      apps,
      series,
      topPages: paths.map((p) => ({ app: p.app, path: p.path, views: p._sum.views ?? 0 })),
      countries,
    });
  } catch (err) {
    console.error("[admin/visits]", err);
    res.status(500).json({ ok: false, error: "Could not load visits." });
  }
});

/** GET /v1/admin/contacts */
adminRouter.get("/contacts", async (_req, res) => {
  try {
    const contacts = await prisma.contactInquiry.findMany({
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    res.json({ ok: true, contacts });
  } catch (err) {
    console.error("[admin/contacts]", err);
    res.status(500).json({ ok: false, error: "Could not list contacts." });
  }
});

/** GET /v1/admin/posts */
adminRouter.get("/posts", async (_req, res) => {
  try {
    const posts = await prisma.socialPost.findMany({
      orderBy: { createdAt: "desc" },
      take: 100,
      include: {
        author: {
          select: { id: true, email: true, name: true, username: true },
        },
        _count: { select: { likes: true, comments: true } },
      },
    });
    res.json({
      ok: true,
      posts: posts.map((p) => ({
        id: p.id,
        title: p.title,
        body: p.body,
        imageUrl: p.imageUrl,
        createdAt: p.createdAt,
        author: p.author,
        likeCount: p._count.likes,
        commentCount: p._count.comments,
      })),
    });
  } catch (err) {
    console.error("[admin/posts]", err);
    res.status(500).json({ ok: false, error: "Could not list posts." });
  }
});

/** DELETE /v1/admin/posts/:id */
adminRouter.delete("/posts/:id", async (req, res) => {
  try {
    await prisma.socialPost.delete({ where: { id: paramId(req.params.id) } });
    res.json({ ok: true });
  } catch (err) {
    console.error("[admin/posts DELETE]", err);
    res.status(500).json({ ok: false, error: "Could not delete post." });
  }
});

/** DELETE /v1/admin/comments/:id */
adminRouter.delete("/comments/:id", async (req, res) => {
  try {
    await prisma.socialComment.delete({
      where: { id: paramId(req.params.id) },
    });
    res.json({ ok: true });
  } catch (err) {
    console.error("[admin/comments DELETE]", err);
    res.status(500).json({ ok: false, error: "Could not delete comment." });
  }
});

/** GET /v1/admin/comments?postId= */
adminRouter.get("/comments", async (req, res) => {
  try {
    const postId =
      typeof req.query.postId === "string" && ID_RE.test(req.query.postId)
        ? req.query.postId
        : undefined;
    const comments = await prisma.socialComment.findMany({
      where: postId ? { postId } : undefined,
      orderBy: { createdAt: "desc" },
      take: 100,
      include: {
        author: {
          select: { id: true, email: true, name: true, username: true },
        },
        post: { select: { id: true, title: true } },
      },
    });
    res.json({ ok: true, comments });
  } catch (err) {
    console.error("[admin/comments]", err);
    res.status(500).json({ ok: false, error: "Could not list comments." });
  }
});

const ADS_PAGE_SIZE = 50;

/** GET /v1/admin/ads?q=&advertiser=&page= */
adminRouter.get("/ads", async (req, res) => {
  try {
    const q = cleanText(typeof req.query.q === "string" ? req.query.q : "").slice(0, 100);
    const rawAdvertiser =
      typeof req.query.advertiser === "string" ? req.query.advertiser : "";
    const advertiser = (AD_ADVERTISERS as readonly string[]).includes(rawAdvertiser)
      ? rawAdvertiser
      : undefined;
    const page = Math.max(1, Math.floor(Number(req.query.page)) || 1);

    const where = {
      ...(advertiser ? { advertiser } : {}),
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

    const [ads, total, active, byAdvertiser] = await Promise.all([
      prisma.ad.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * ADS_PAGE_SIZE,
        take: ADS_PAGE_SIZE,
      }),
      prisma.ad.count({ where }),
      prisma.ad.count({ where: { active: true } }),
      prisma.ad.groupBy({ by: ["advertiser"], _count: { _all: true } }),
    ]);

    res.json({
      ok: true,
      ads,
      total,
      page,
      pageSize: ADS_PAGE_SIZE,
      activeTotal: active,
      byAdvertiser: Object.fromEntries(
        byAdvertiser.map((r) => [r.advertiser, r._count._all]),
      ),
      options: { advertisers: AD_ADVERTISERS, kinds: AD_KINDS, designs: AD_DESIGNS },
    });
  } catch (err) {
    console.error("[admin/ads]", err);
    res.status(500).json({ ok: false, error: "Could not list ads." });
  }
});

/** POST /v1/admin/ads */
adminRouter.post(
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

/** PATCH /v1/admin/ads/:id — { active } */
adminRouter.patch("/ads/:id", async (req, res) => {
  const parsed = z.object({ active: z.boolean() }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: "Send { active: boolean }." });
    return;
  }
  try {
    const ad = await prisma.ad.update({
      where: { id: paramId(req.params.id) },
      data: { active: parsed.data.active },
    });
    res.json({ ok: true, ad });
  } catch (err) {
    console.error("[admin/ads PATCH]", err);
    res.status(404).json({ ok: false, error: "Ad not found." });
  }
});

/** DELETE /v1/admin/ads/:id */
adminRouter.delete("/ads/:id", async (req, res) => {
  try {
    await prisma.ad.delete({ where: { id: paramId(req.params.id) } });
    res.json({ ok: true });
  } catch (err) {
    console.error("[admin/ads DELETE]", err);
    res.status(404).json({ ok: false, error: "Ad not found." });
  }
});

export default adminRouter;
