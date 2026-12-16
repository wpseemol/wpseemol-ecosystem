import { Router } from "express";
import { z } from "zod";
import { prisma } from "@/db";
import { hashPassword, verifyPassword } from "@/lib/password";
import {
  createLoginSession,
  publicUser,
} from "@/lib/session";
import { requireAuth, type AuthedRequest } from "@/middleware/auth";

const appLevelSchema = z.enum(["locate", "wpseemol"]);

const registerSchema = z.object({
  email: z.string().trim().email().max(200),
  password: z.string().min(8).max(128),
  name: z.string().trim().min(1).max(120).optional(),
  level: appLevelSchema.default("wpseemol"),
});

const loginSchema = z.object({
  email: z.string().trim().email().max(200),
  password: z.string().min(1).max(128),
  /** Which app is signing in — saved on the session + login history */
  level: appLevelSchema,
});

const authRouter: Router = Router();

function clientMeta(req: AuthedRequest) {
  const forwarded = req.header("x-forwarded-for");
  const ip =
    (forwarded ? forwarded.split(",")[0]?.trim() : null) ||
    req.socket.remoteAddress ||
    null;
  return {
    ip,
    userAgent: req.header("user-agent") || null,
  };
}

/**
 * POST /v1/auth/register
 * Create a shared account (usable from locate + wpseemol).
 */
authRouter.post("/register", async (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      ok: false,
      error: "Validation failed.",
      issues: parsed.error.flatten().fieldErrors,
    });
    return;
  }

  const { email, password, name, level } = parsed.data;
  const normalized = email.toLowerCase();

  try {
    const existing = await prisma.user.findUnique({
      where: { email: normalized },
      select: { id: true },
    });
    if (existing) {
      res.status(409).json({ ok: false, error: "Email already registered." });
      return;
    }

    const user = await prisma.user.create({
      data: {
        email: normalized,
        name: name || null,
        passwordHash: hashPassword(password),
      },
    });

    const meta = clientMeta(req);
    const { token, session } = await createLoginSession({
      userId: user.id,
      level,
      ip: meta.ip,
      userAgent: meta.userAgent,
    });

    res.status(201).json({
      ok: true,
      token,
      level: session.level,
      expiresAt: session.expiresAt,
      user: publicUser(user),
    });
  } catch (err) {
    console.error("[auth/register]", err);
    res.status(500).json({ ok: false, error: "Could not register." });
  }
});

/**
 * POST /v1/auth/login
 * Sign in from locate or wpseemol — level is stored for history.
 */
authRouter.post("/login", async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      ok: false,
      error: "Validation failed.",
      issues: parsed.error.flatten().fieldErrors,
    });
    return;
  }

  const { email, password, level } = parsed.data;
  const normalized = email.toLowerCase();

  try {
    const user = await prisma.user.findUnique({ where: { email: normalized } });
    if (!user || !verifyPassword(password, user.passwordHash)) {
      res.status(401).json({ ok: false, error: "Invalid email or password." });
      return;
    }

    const meta = clientMeta(req);
    const { token, session } = await createLoginSession({
      userId: user.id,
      level,
      ip: meta.ip,
      userAgent: meta.userAgent,
    });

    res.json({
      ok: true,
      token,
      level: session.level,
      expiresAt: session.expiresAt,
      user: publicUser(user),
    });
  } catch (err) {
    console.error("[auth/login]", err);
    res.status(500).json({ ok: false, error: "Could not log in." });
  }
});

/**
 * GET /v1/auth/me
 * Current user + session level (Authorization: Bearer <token>).
 */
authRouter.get("/me", requireAuth, async (req: AuthedRequest, res) => {
  res.json({
    ok: true,
    user: req.auth!.user,
    level: req.auth!.level,
  });
});

/**
 * GET /v1/auth/logins?level=locate|wpseemol
 * Show saved login history for the current user.
 */
authRouter.get("/logins", requireAuth, async (req: AuthedRequest, res) => {
  const levelFilter = appLevelSchema.optional().safeParse(req.query.level);
  if (!levelFilter.success) {
    res.status(400).json({
      ok: false,
      error: "Invalid level. Use locate or wpseemol.",
    });
    return;
  }

  try {
    const logins = await prisma.loginEvent.findMany({
      where: {
        userId: req.auth!.user.id,
        ...(levelFilter.data ? { level: levelFilter.data } : {}),
      },
      orderBy: { createdAt: "desc" },
      take: 50,
      select: {
        id: true,
        level: true,
        ip: true,
        userAgent: true,
        createdAt: true,
      },
    });

    res.json({
      ok: true,
      count: logins.length,
      logins,
    });
  } catch (err) {
    console.error("[auth/logins]", err);
    res.status(500).json({ ok: false, error: "Could not load logins." });
  }
});

/**
 * POST /v1/auth/logout
 * Revoke the current bearer session.
 */
authRouter.post("/logout", requireAuth, async (req: AuthedRequest, res) => {
  try {
    await prisma.session.update({
      where: { id: req.auth!.sessionId },
      data: { revokedAt: new Date() },
    });
    res.json({ ok: true });
  } catch (err) {
    console.error("[auth/logout]", err);
    res.status(500).json({ ok: false, error: "Could not log out." });
  }
});

export default authRouter;
