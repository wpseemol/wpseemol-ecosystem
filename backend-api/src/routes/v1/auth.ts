import { Prisma } from "@prisma/client";
import { httpUrl, optionalSafeText, safeText } from "@/lib/validation";
import { Router } from "express";
import { z } from "zod";
import { prisma } from "@/db";
import {
  exchangeGoogleCode,
  frontendRedirectBaseForLevel,
  googleAuthUrl,
  googleConfigured,
  type FrontendLevel,
  type FrontendTarget,
} from "@/lib/google-oauth";
import { createOAuthState, parseOAuthState, RETURN_APPS } from "@/lib/oauth-state";
import { hashPassword, verifyPassword } from "@/lib/password";
import { roleForEmail } from "@/lib/roles";
import { composeFullName, splitFullName } from "@/lib/person-name";
import {
  clearAllSessionCookies,
  setAllSessionCookies,
  setSessionCookie,
} from "@/lib/session-cookie";
import {
  createDualLoginSessions,
  publicUser,
  revokeAllUserSessions,
  SOCIAL_KEYS,
  type SocialKey,
} from "@/lib/session";
import { requireAuth, type AuthedRequest } from "@/middleware/auth";
import { rateLimit } from "@/middleware/rate-limit";

const appLevelSchema = z.enum([
  "locate",
  "wpseemol",
  "tictactoe",
  "admin",
  "social",
  "sudoku",
]);

const registerSchema = z.object({
  email: z.string().trim().email().max(200),
  password: z.string().min(8).max(128),
  name: optionalSafeText("Name", 120),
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

const namePartSchema = (label: string) => safeText(label, 60);

const optionalMiddleSchema = optionalSafeText("Middle name", 60);

const socialUrlSchema = z
  .union([
    httpUrl(300),
    z.literal(""),
    z.null(),
  ])
  .optional();

const phoneSchema = z.preprocess(
  (v) => (typeof v === "string" ? v.replace(/[\s\-().]/g, "") || null : v),
  z
    .string()
    .regex(/^\+[1-9]\d{6,14}$/, "Use international format, e.g. +8801712345678.")
    .nullable()
    .optional(),
);

/** "YYYY-MM-DD", a real calendar date, age 5–120. "" / null clears it. */
const birthDateSchema = z.preprocess(
  (v) => (typeof v === "string" && v.trim() === "" ? null : v),
  z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Use a date like 1998-04-21.")
    .refine((v) => {
      const d = new Date(`${v}T00:00:00.000Z`);
      return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
    }, "That date doesn't exist.")
    .refine((v) => {
      const d = new Date(`${v}T00:00:00.000Z`);
      const now = new Date();
      const age = (now.getTime() - d.getTime()) / (365.25 * 24 * 3600 * 1000);
      return age >= 5 && age <= 120;
    }, "Enter a real date of birth (age 5–120).")
    .nullable()
    .optional(),
);

const profileSchema = z.object({
  username: z.preprocess(
    (v) => (typeof v === "string" && v.trim() === "" ? null : v),
    usernameSchema.nullable().optional(),
  ),
  firstName: namePartSchema("First name").optional(),
  /** Optional — user may skip */
  middleName: optionalMiddleSchema,
  lastName: namePartSchema("Last name").optional(),
  /** Custom image URL — null / "" clears it so Gmail (or letter) avatar shows again */
  imageUrl: z
    .union([httpUrl(2000), z.literal(""), z.null()])
    .optional(),
  /** International format; "" / null clears it */
  whatsapp: z.preprocess(
    (v) =>
      typeof v === "string"
        ? v.replace(/[\s\-().]/g, "") || null
        : v,
    z
      .string()
      .regex(
        /^\+[1-9]\d{6,14}$/,
        "Use international format, e.g. +8801712345678.",
      )
      .nullable()
      .optional(),
  ),
  /** Replaces the whole set; omitted / "" keys are removed */
  socialLinks: z
    .object({
      facebook: socialUrlSchema,
      instagram: socialUrlSchema,
      x: socialUrlSchema,
      linkedin: socialUrlSchema,
      github: socialUrlSchema,
      youtube: socialUrlSchema,
      tiktok: socialUrlSchema,
      website: socialUrlSchema,
    } satisfies Record<SocialKey, z.ZodTypeAny>)
    .strict()
    .nullable()
    .optional(),
  emailPublic: z.boolean().optional(),
  phone: phoneSchema,
  phonePublic: z.boolean().optional(),
  birthDate: birthDateSchema,
  birthDatePublic: z.boolean().optional(),
});

const PRIVACY_KEYS = ["emailPublic", "phone", "phonePublic", "birthDate", "birthDatePublic"] as const;

const authRouter: Router = Router();

function cleanSocialLinks(
  input: Partial<Record<SocialKey, string | null | undefined>> | null,
): Record<string, string> | null {
  if (!input) return null;
  const out: Record<string, string> = {};
  for (const key of SOCIAL_KEYS) {
    const v = input[key];
    if (typeof v === "string" && v.trim()) out[key] = v.trim();
  }
  return Object.keys(out).length ? out : null;
}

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
  level: FrontendTarget = "wpseemol",
) {
  const base = frontendRedirectBaseForLevel(level);
  const url = new URL("/login", base);
  url.searchParams.set("error", message);
  res.redirect(url.toString());
}

/** Best-effort redirect target from OAuth state (before parse may fail). */
function levelFromStateParam(stateRaw: string | null): FrontendTarget {
  if (!stateRaw) return "wpseemol";
  const state = parseOAuthState(stateRaw);
  if (state?.app) return state.app;
  if (
    state?.level === "locate" ||
    state?.level === "tictactoe" ||
    state?.level === "admin" ||
    state?.level === "social" ||
    state?.level === "sudoku"
  ) {
    return state.level;
  }
  return "wpseemol";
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

    const appParsed = z.enum(RETURN_APPS).optional().safeParse(req.query.app);
    if (!appParsed.success || (appParsed.data && levelParsed.data !== "wpseemol")) {
      res.status(400).json({ ok: false, error: "Invalid app." });
      return;
    }

    const state = createOAuthState(levelParsed.data, appParsed.data);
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

    const level: FrontendTarget = state.app ?? (state.level as FrontendLevel);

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
    const fromGoogle = splitFullName(profile.name);

    if (user) {
      const fillNames =
        !user.firstName && !user.lastName
          ? {
              firstName: fromGoogle.firstName,
              middleName: fromGoogle.middleName,
              lastName: fromGoogle.lastName,
            }
          : {};
      user = await prisma.user.update({
        where: { id: user.id },
        data: {
          googleId: profile.id,
          email: profile.email,
          // First Google link proves the address; drop any password set before that.
          ...(!user.googleId ? { passwordHash: null } : {}),
          // Keep custom username / name parts; refresh Google display + photo
          name:
            composeFullName(
              fillNames.firstName ?? user.firstName,
              fillNames.middleName ?? user.middleName,
              fillNames.lastName ?? user.lastName,
            ) ||
            profile.name ||
            user.name,
          googleImageUrl: profile.picture ?? user.googleImageUrl,
          ...fillNames,
          // Google birthday only fills an empty field — the user's own edit wins
          ...(!user.birthDate && profile.birthDate
            ? { birthDate: new Date(`${profile.birthDate}T00:00:00.000Z`) }
            : {}),
          // Role mirrors ADMIN_EMAILS (promote and demote)
          role: desiredRole,
        },
      });
    } else {
      user = await prisma.user.create({
        data: {
          email: profile.email,
          googleId: profile.id,
          name: profile.name,
          firstName: fromGoogle.firstName,
          middleName: fromGoogle.middleName,
          lastName: fromGoogle.lastName,
          googleImageUrl: profile.picture,
          birthDate: profile.birthDate ? new Date(`${profile.birthDate}T00:00:00.000Z`) : null,
          passwordHash: null,
          role: desiredRole,
        },
      });
    }

    if (user.disabledAt) {
      redirectWithError(res, "account_disabled", level);
      return;
    }

    const meta = clientMeta(req as AuthedRequest);
    const { primary, tokens } = await createDualLoginSessions({
      userId: user.id,
      primaryLevel: state.level,
      ip: meta.ip,
      userAgent: meta.userAgent,
    });

    const base = frontendRedirectBaseForLevel(level);
    const url = new URL("/login/callback", base);
    url.searchParams.set("token", primary.token);
    url.searchParams.set("level", primary.session.level);
    setAllSessionCookies(res, tokens);
    res.redirect(url.toString());
  } catch (err) {
    console.error("[auth/google/callback]", err);
    const msg = err instanceof Error ? err.message : "";
    // Prisma client / URL mix-ups surface as opaque google_failed otherwise.
    if (
      /file:|datasource|Can't reach database|P1001|P1017|PrismaClientInitialization/i.test(
        msg,
      )
    ) {
      redirectWithError(res, "db_unavailable", levelHint);
      return;
    }
    redirectWithError(res, "google_failed", levelHint);
  }
});

/**
 * Password login is off unless ALLOW_PASSWORD_LOGIN=true — every app signs in
 * with Google. Registering an address doesn't prove you own it, so while it's
 * off nobody can pre-claim someone's account.
 */
function passwordLoginEnabled() {
  return process.env.ALLOW_PASSWORD_LOGIN?.trim().toLowerCase() === "true";
}

function requirePasswordLogin(
  _req: unknown,
  res: { status: (n: number) => { json: (b: unknown) => void } },
  next: () => void,
) {
  if (passwordLoginEnabled()) next();
  else res.status(404).json({ ok: false, error: "Password login is turned off — sign in with Google." });
}

/**
 * POST /v1/auth/register — password accounts (only with ALLOW_PASSWORD_LOGIN)
 */
authRouter.post(
  "/register",
  requirePasswordLogin,
  rateLimit({ name: "auth-register", windowMs: 60 * 60_000, max: 5 }),
  async (req, res) => {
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

    // Admin only ever comes from a verified Google sign-in, never from registering.
    const user = await prisma.user.create({
      data: {
        email: normalized,
        name: name || null,
        passwordHash: hashPassword(password),
      },
    });

    const meta = clientMeta(req);
    const { primary, tokens } = await createDualLoginSessions({
      userId: user.id,
      primaryLevel: level,
      ip: meta.ip,
      userAgent: meta.userAgent,
    });

    setAllSessionCookies(res, tokens);
    res.status(201).json({
      ok: true,
      token: primary.token,
      level: primary.session.level,
      expiresAt: primary.session.expiresAt,
      user: publicUser(user),
    });
  } catch (err) {
    console.error("[auth/register]", err);
    res.status(500).json({ ok: false, error: "Could not register." });
  }
  },
);

/**
 * POST /v1/auth/login — password login (locate). wpseemol uses Google.
 */
authRouter.post(
  "/login",
  requirePasswordLogin,
  rateLimit({ name: "auth-login", windowMs: 10 * 60_000, max: 10 }),
  async (req, res) => {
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
    if (user.disabledAt) {
      res.status(403).json({ ok: false, error: "This account is disabled." });
      return;
    }

    const meta = clientMeta(req);
    const { primary, tokens } = await createDualLoginSessions({
      userId: user.id,
      primaryLevel: level,
      ip: meta.ip,
      userAgent: meta.userAgent,
    });

    setAllSessionCookies(res, tokens);
    res.json({
      ok: true,
      token: primary.token,
      level: primary.session.level,
      expiresAt: primary.session.expiresAt,
      user: publicUser(user),
    });
  } catch (err) {
    console.error("[auth/login]", err);
    res.status(500).json({ ok: false, error: "Could not log in." });
  }
  },
);

authRouter.get("/me", requireAuth, async (req: AuthedRequest, res) => {
  // Refresh only this app's cookie — never revive the other app after logout
  setSessionCookie(res, req.auth!.token, req.auth!.level);
  res.json({
    ok: true,
    user: req.auth!.user,
    level: req.auth!.level,
  });
});

/**
 * PATCH /v1/auth/profile
 * Set name parts, username, and/or custom image.
 */
authRouter.patch("/profile", requireAuth, async (req: AuthedRequest, res) => {
  const parsed = profileSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      ok: false,
      error: parsed.error.issues[0]?.message || "Validation failed.",
      issues: parsed.error.flatten().fieldErrors,
    });
    return;
  }

  const data = parsed.data;
  const touchingNames =
    data.firstName !== undefined ||
    data.middleName !== undefined ||
    data.lastName !== undefined;

  if (
    data.username === undefined &&
    data.imageUrl === undefined &&
    data.whatsapp === undefined &&
    data.socialLinks === undefined &&
    PRIVACY_KEYS.every((k) => data[k] === undefined) &&
    !touchingNames
  ) {
    res.status(400).json({ ok: false, error: "Nothing to update." });
    return;
  }

  if (touchingNames) {
    if (!data.firstName?.trim()) {
      res.status(400).json({ ok: false, error: "First name is required." });
      return;
    }
    if (!data.lastName?.trim()) {
      res.status(400).json({ ok: false, error: "Last name is required." });
      return;
    }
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

    const nextFirst = touchingNames
      ? data.firstName!.trim()
      : req.auth!.user.firstName;
    const nextMiddle = touchingNames
      ? data.middleName === undefined
        ? req.auth!.user.middleName
        : data.middleName
      : req.auth!.user.middleName;
    const nextLast = touchingNames
      ? data.lastName!.trim()
      : req.auth!.user.lastName;

    const user = await prisma.user.update({
      where: { id: req.auth!.user.id },
      data: {
        ...(data.username !== undefined
          ? { username: data.username || null }
          : {}),
        ...(data.imageUrl !== undefined
          ? { imageUrl: data.imageUrl ? data.imageUrl : null }
          : {}),
        ...(data.whatsapp !== undefined
          ? { whatsapp: data.whatsapp || null }
          : {}),
        ...(data.socialLinks !== undefined
          ? { socialLinks: cleanSocialLinks(data.socialLinks) ?? Prisma.DbNull }
          : {}),
        ...(data.emailPublic !== undefined ? { emailPublic: data.emailPublic } : {}),
        ...(data.phone !== undefined ? { phone: data.phone || null } : {}),
        ...(data.phonePublic !== undefined ? { phonePublic: data.phonePublic } : {}),
        ...(data.birthDate !== undefined
          ? { birthDate: data.birthDate ? new Date(`${data.birthDate}T00:00:00.000Z`) : null }
          : {}),
        ...(data.birthDatePublic !== undefined ? { birthDatePublic: data.birthDatePublic } : {}),
        ...(touchingNames
          ? {
              firstName: nextFirst,
              middleName: nextMiddle || null,
              lastName: nextLast,
              name: composeFullName(nextFirst, nextMiddle, nextLast),
            }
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
    // One auth system: logout from locate / wpseemol / future tools ends all sessions
    await revokeAllUserSessions(req.auth!.user.id);
    clearAllSessionCookies(res);
    res.json({ ok: true });
  } catch (err) {
    console.error("[auth/logout]", err);
    res.status(500).json({ ok: false, error: "Could not log out." });
  }
});

export default authRouter;
