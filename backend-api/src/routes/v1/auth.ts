import { Router } from "express";
import { z } from "zod";
import { prisma } from "@/db";
import {
  exchangeGoogleCode,
  frontendRedirectBaseForLevel,
  googleAuthUrl,
  googleConfigured,
  type FrontendLevel,
} from "@/lib/google-oauth";
import { createOAuthState, parseOAuthState } from "@/lib/oauth-state";
import { hashPassword, verifyPassword } from "@/lib/password";
import { roleForEmail } from "@/lib/roles";
import {
  clearSessionCookie,
  setSessionCookie,
} from "@/lib/session-cookie";
import { createLoginSession, publicUser } from "@/lib/session";
import { requireAuth, type AuthedRequest } from "@/middleware/auth";

const appLevelSchema = z.enum(["locate", "wpseemol"]);

const registerSchema = z.object({
  email: z.string().trim().email().max(200),
  password: z.string().min(8).max(128),
  name: z.string().trim().min(1).max(120).optional(),
  level: appLevelSchema.default("locate"),
});

const loginSchema = z.object({
  email: z.string().trim().email().max(200),
  password: z.string().min(1).max(128),
  level: appLevelSchema,
});

const usernameSchema = z
  .string()
  .trim()
  .min(3, "Username must be at least 3 characters.")
  .max(32, "Username must be at most 32 characters.")
  .regex(
    /^[a-zA-Z0-9_]+$/,
    "Username: letters, numbers, and underscore only.",
  );

const profileSchema = z.object({
  username: z.preprocess(
    (v) => (typeof v === "string" && v.trim() === "" ? null : v),
    usernameSchema.nullable().optional(),
  ),
  /** Custom image URL — null / "" clears it so Gmail (or letter) avatar shows again */
  imageUrl: z
    .union([z.string().trim().url().max(2000), z.literal(""), z.null()])
    .optional(),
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

function redirectWithError(
  res: { redirect: (url: string) => void },
  message: string,
  level: FrontendLevel = "wpseemol",
) {
  const base = frontendRedirectBaseForLevel(level);
  const url = new URL("/login", base);
  url.searchParams.set("error", message);
  res.redirect(url.toString());
}

/** Best-effort level from OAuth state (before parse may fail). */
function levelFromStateParam(stateRaw: string | null): FrontendLevel {
  if (!stateRaw) return "wpseemol";
  const state = parseOAuthState(stateRaw);
  return state?.level === "locate" ? "locate" : "wpseemol";
}

/**
 * GET /v1/auth/google?level=wpseemol
 * Start Google OAuth (wpseemol primary).
 */
authRouter.get("/google", (req, res) => {
  try {
    if (!googleConfigured()) {
      res.status(503).json({
        ok: false,
        error:
          "Google login is not configured. Add GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REDIRECT_URI to backend-api/.env",
      });
      return;
    }

    const levelParsed = appLevelSchema.safeParse(req.query.level ?? "wpseemol");
    if (!levelParsed.success) {
      res.status(400).json({ ok: false, error: "Invalid level." });
      return;
    }

    const state = createOAuthState(levelParsed.data);
    res.redirect(googleAuthUrl(state));
  } catch (err) {
    console.error("[auth/google]", err);
    res.status(500).json({ ok: false, error: "Could not start Google login." });
  }
});

/**
 * GET /v1/auth/google/callback
 * Google redirects here — upsert user (Gmail name + photo), issue session.
 */
authRouter.get("/google/callback", async (req, res) => {
  const stateRawEarly =
    typeof req.query.state === "string" ? req.query.state : null;
  const levelHint = levelFromStateParam(stateRawEarly);

  try {
    if (!googleConfigured()) {
      redirectWithError(res, "google_not_configured", levelHint);
      return;
    }

    const err = typeof req.query.error === "string" ? req.query.error : null;
    if (err) {
      redirectWithError(res, err, levelHint);
      return;
    }

    const code = typeof req.query.code === "string" ? req.query.code : null;
    const stateRaw = stateRawEarly;
    if (!code || !stateRaw) {
      redirectWithError(res, "missing_code", levelHint);
      return;
    }

    const state = parseOAuthState(stateRaw);
    if (!state) {
      redirectWithError(res, "invalid_state", levelHint);
      return;
    }

    const level = state.level as FrontendLevel;

    const profile = await exchangeGoogleCode(code);
    if (!profile.emailVerified) {
      redirectWithError(res, "email_not_verified", level);
      return;
    }

    let user = await prisma.user.findFirst({
      where: {
        OR: [{ googleId: profile.id }, { email: profile.email }],
      },
    });

    const desiredRole = roleForEmail(profile.email);

    if (user) {
      user = await prisma.user.update({
        where: { id: user.id },
        data: {
          googleId: profile.id,
          email: profile.email,
          // Keep custom username; refresh Google name/photo defaults
          name: profile.name ?? user.name,
          googleImageUrl: profile.picture ?? user.googleImageUrl,
          // Promote if listed in ADMIN_EMAILS (never demote here)
          ...(desiredRole === "admin" && user.role !== "admin"
            ? { role: "admin" }
            : {}),
        },
      });
    } else {
      user = await prisma.user.create({
        data: {
          email: profile.email,
          googleId: profile.id,
          name: profile.name,
          googleImageUrl: profile.picture,
          passwordHash: null,
          role: desiredRole,
        },
      });
    }

    const meta = clientMeta(req as AuthedRequest);
    const { token, session } = await createLoginSession({
      userId: user.id,
      level: state.level,
      ip: meta.ip,
      userAgent: meta.userAgent,
    });

    const base = frontendRedirectBaseForLevel(level);
    const url = new URL("/login/callback", base);
    url.searchParams.set("token", token);
    url.searchParams.set("level", session.level);
    setSessionCookie(res, token);
    res.redirect(url.toString());
  } catch (err) {
    console.error("[auth/google/callback]", err);
    redirectWithError(res, "google_failed", levelHint);
  }
});

/**
 * POST /v1/auth/register — password accounts (e.g. locate)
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
        role: roleForEmail(normalized),
      },
    });

    const meta = clientMeta(req);
    const { token, session } = await createLoginSession({
      userId: user.id,
      level,
      ip: meta.ip,
      userAgent: meta.userAgent,
    });

    setSessionCookie(res, token);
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
 * POST /v1/auth/login — password login (locate). wpseemol uses Google.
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
    if (
      !user ||
      !user.passwordHash ||
      !verifyPassword(password, user.passwordHash)
    ) {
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

    setSessionCookie(res, token);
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

authRouter.get("/me", requireAuth, async (req: AuthedRequest, res) => {
  // Refresh cookie so the other frontend (locate ↔ wpseemol) can pick up the session
  setSessionCookie(res, req.auth!.token);
  res.json({
    ok: true,
    user: req.auth!.user,
    level: req.auth!.level,
  });
});

/**
 * PATCH /v1/auth/profile
 * Set username and/or custom image (defaults stay Gmail name + photo).
 */
authRouter.patch("/profile", requireAuth, async (req: AuthedRequest, res) => {
  const parsed = profileSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      ok: false,
      error: "Validation failed.",
      issues: parsed.error.flatten().fieldErrors,
    });
    return;
  }

  const data = parsed.data;
  if (data.username === undefined && data.imageUrl === undefined) {
    res.status(400).json({ ok: false, error: "Nothing to update." });
    return;
  }

  try {
    if (data.username) {
      const taken = await prisma.user.findFirst({
        where: {
          username: data.username,
          NOT: { id: req.auth!.user.id },
        },
        select: { id: true },
      });
      if (taken) {
        res.status(409).json({ ok: false, error: "Username already taken." });
        return;
      }
    }

    const user = await prisma.user.update({
      where: { id: req.auth!.user.id },
      data: {
        ...(data.username !== undefined
          ? { username: data.username || null }
          : {}),
        ...(data.imageUrl !== undefined
          ? { imageUrl: data.imageUrl ? data.imageUrl : null }
          : {}),
      },
    });

    res.json({ ok: true, user: publicUser(user) });
  } catch (err) {
    console.error("[auth/profile]", err);
    res.status(500).json({ ok: false, error: "Could not update profile." });
  }
});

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

authRouter.post("/logout", requireAuth, async (req: AuthedRequest, res) => {
  try {
    await prisma.session.update({
      where: { id: req.auth!.sessionId },
      data: { revokedAt: new Date() },
    });
    clearSessionCookie(res);
    res.json({ ok: true });
  } catch (err) {
    console.error("[auth/logout]", err);
    res.status(500).json({ ok: false, error: "Could not log out." });
  }
});

export default authRouter;
