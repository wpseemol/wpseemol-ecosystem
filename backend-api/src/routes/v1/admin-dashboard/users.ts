import { Router } from "express";
import { z } from "zod";
import { prisma } from "@/db";
import { adminEmails, isAdminEmail } from "@/lib/roles";
import { cleanText, rejectBadId } from "@/lib/validation";
import type { AuthedRequest } from "@/middleware/auth";
import { paramId } from "@/routes/v1/admin-dashboard/params";

const router: Router = Router();
router.param("id", rejectBadId);

/** Admin access comes from ADMIN_EMAILS only, so the only user switch is disable. */
const patchUserSchema = z.object({ disabled: z.boolean() }).strict();

/** GET /v1/admin-dashboard/users?q=&role= */
router.get("/users", async (req, res) => {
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

/** PATCH /v1/admin-dashboard/users/:id — disable / enable */
router.patch("/users/:id", async (req: AuthedRequest, res) => {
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

export default router;
