import { Router } from "express";
import { z } from "zod";
import { prisma } from "@/db";
import { AD_ADVERTISERS, AD_DESIGNS, AD_KINDS, adInputSchema } from "@/lib/ads";
import { requireAuth, requireRole, type AuthedRequest } from "@/middleware/auth";
import { rateLimit } from "@/middleware/rate-limit";

const adminRouter: Router = Router();

function paramId(value: string | string[]): string {
  return Array.isArray(value) ? value[0] : value;
}

adminRouter.use(requireAuth, requireRole("admin"));

const patchUserSchema = z.object({
  role: z.enum(["user", "admin"]).optional(),
  disabled: z.boolean().optional(),
});

/** GET /v1/admin/users?q=&role= */
adminRouter.get("/users", async (req, res) => {
  try {
    const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
    const roleRaw =
      typeof req.query.role === "string" ? req.query.role.trim() : "";
    const role =
      roleRaw === "user" || roleRaw === "admin" ? roleRaw : undefined;

    const users = await prisma.user.findMany({
      where: {
        ...(role ? { role } : {}),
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
        role: u.role,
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

/** PATCH /v1/admin/users/:id — role / disable */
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
    if (id === req.auth!.user.id && parsed.data.role === "user") {
      res.status(400).json({ ok: false, error: "Cannot demote yourself." });
      return;
    }

    const data: { role?: "user" | "admin"; disabledAt?: Date | null } = {};
    if (parsed.data.role) data.role = parsed.data.role;
    if (typeof parsed.data.disabled === "boolean") {
      data.disabledAt = parsed.data.disabled ? new Date() : null;
    }

    const user = await prisma.user.update({
      where: { id },
      data,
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
      typeof req.query.postId === "string" ? req.query.postId : undefined;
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
    const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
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
