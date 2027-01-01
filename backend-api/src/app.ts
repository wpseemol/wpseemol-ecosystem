import cors from "cors";
import express, { type Express, type NextFunction, type Request, type Response } from "express";
import { z } from "zod";
import { prisma } from "@/db";
import { publicRedirects } from "@/lib/public-links";
import { storageDriver, uploadsDir } from "@/lib/storage";
import { optionalSafeText, safeText } from "@/lib/validation";
import { rateLimit } from "@/middleware/rate-limit";
import { siteLock } from "@/middleware/site-lock";
import v1Router from "@/routes/v1";
import healthRouter from "@/routes/v1/health";

const contactSchema = z.object({
  name: safeText("Name", 120, { min: 2 }),
  email: z.string().trim().email().max(200),
  subject: safeText("Subject", 200, { min: 3 }),
  message: safeText("Message", 8000, { min: 20, multiline: true }),
  projectType: optionalSafeText("Project type", 120),
  budget: optionalSafeText("Budget", 80),
  // honeypot — bots fill this; humans leave blank
  company: z.string().optional().or(z.literal("")),
});

function allowedOrigins(): string[] {
  const raw = process.env.CORS_ORIGINS || process.env.FRONTEND_URL || "";
  const list = raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  // Every ecosystem frontend is always allowed (its FRONTEND_*_URL), so a stale
  // CORS_ORIGINS list can never make one app look "logged out" (blocked /auth/me).
  for (const key of [
    "FRONTEND_URL",
    "FRONTEND_WPSEEMOL_URL",
    "FRONTEND_LOCATE_URL",
    "FRONTEND_TICTACTOE_URL",
    "FRONTEND_ADMIN_URL",
    "FRONTEND_SOCIAL_URL",
    "FRONTEND_SUDOKU_URL",
    "FRONTEND_SKETCH_URL",
  ]) {
    const v = process.env[key]?.trim().replace(/\/+$/, "");
    if (v) list.push(v);
  }
  if (isProduction()) {
    list.push(
      "https://www.wpseemol.com",
      "https://wpseemol.com",
      "https://locate.wpseemol.com",
      "https://tictactoe.wpseemol.com",
      "https://admin.wpseemol.com",
      "https://social.wpseemol.com",
      "https://sketch.wpseemol.com",
      "https://sudoku.wpseemol.com",
      // Keep the previous domain working until DNS + Vercel cut over.
      "https://www.wpseemol.site",
      "https://wpseemol.site",
      "https://locate.wpseemol.site",
      "https://tictactoe.wpseemol.site",
      "https://admin.wpseemol.site",
      "https://social.wpseemol.site",
      "https://sketch.wpseemol.site",
      "https://sudoku.wpseemol.site",
    );
  }
  // Local dev: every ecosystem app (localhost:3000–3009) may call the API,
  // even when CORS_ORIGINS only lists some of them.
  if (!isProduction()) {
    for (let port = 3000; port <= 3009; port++) {
      list.push(`http://localhost:${port}`, `http://127.0.0.1:${port}`);
    }
  }
  if (list.length) return [...new Set(list)];
  return [
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "http://localhost:3001",
    "http://127.0.0.1:3001",
    "http://localhost:3002",
    "http://127.0.0.1:3002",
    "http://localhost:3003",
    "http://127.0.0.1:3003",
    "http://localhost:3004",
    "http://127.0.0.1:3004",
    "http://localhost:3005",
    "http://127.0.0.1:3005",
    "http://localhost:3006",
    "http://127.0.0.1:3006",
    "https://www.wpseemol.com",
    "https://wpseemol.com",
    "https://locate.wpseemol.com",
    "https://tictactoe.wpseemol.com",
    "https://admin.wpseemol.com",
    "https://social.wpseemol.com",
    "https://sketch.wpseemol.com",
    "https://sudoku.wpseemol.com",
    "https://www.wpseemol.site",
    "https://wpseemol.site",
    "https://locate.wpseemol.site",
    "https://tictactoe.wpseemol.site",
    "https://admin.wpseemol.site",
    "https://social.wpseemol.site",
    "https://sketch.wpseemol.site",
    "https://sudoku.wpseemol.site",
  ];
}

function isProduction(): boolean {
  const mode = process.env.APP_ENV || process.env.NODE_ENV;
  return mode === "production" || mode === "pro";
}

export function createApp(): Express {
  const app = express();

  app.use(
    cors({
      origin(origin, cb) {
        const allowed = allowedOrigins();
        if (!origin || allowed.includes(origin)) {
          cb(null, true);
          return;
        }
        cb(new Error(`CORS blocked: ${origin}`));
      },
      // PATCH required for /v1/auth/profile; PUT/DELETE for future mutations
      methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
      allowedHeaders: [
        "Content-Type",
        "Accept",
        "Authorization",
        "X-App-Level",
        "X-Api-Public-Key",
      ],
      // Shared login across wpseemol + locate (+ future tools)
      credentials: true,
      maxAge: 86400,
    }),
  );
  app.use(express.json({ limit: "32kb" }));

  // The API must never outrank the real sites for brand searches.
  app.use((_req, res, next) => {
    res.setHeader("X-Robots-Tag", "noindex, nofollow");
    next();
  });
  app.get("/robots.txt", (_req, res) => {
    res.type("text/plain").send("User-agent: *\nDisallow: /\n");
  });

  // Prod: health + Google OAuth callback public; everything else needs site Origin
  app.use(siteLock);

  // Dev static fallback for any existing local uploads — http://localhost:4000/media/...
  if (!isProduction() || storageDriver() === "local") {
    app.use("/media", express.static(uploadsDir(), { fallthrough: true }));
  }

  app.get("/", (_req, res) => {
    if (isProduction()) {
      const { wpseemol, locate, health } = publicRedirects();
      const label = (url: string) => url.replace(/^https?:\/\//, "");
      res
        .status(200)
        .type("html")
        .send(`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>wpseemol API</title>
  <meta name="robots" content="noindex, nofollow" />
  <style>
    body { font-family: system-ui, sans-serif; max-width: 32rem; margin: 4rem auto; padding: 0 1.25rem; line-height: 1.5; color: #111; }
    a { color: #0b57d0; }
    ul { padding-left: 1.2rem; }
  </style>
</head>
<body>
  <p>This is the <strong>wpseemol API</strong> — not the website.</p>
  <p>Go to:</p>
  <ul>
    <li><a href="${wpseemol}">${label(wpseemol)}</a></li>
    <li><a href="${locate}">${label(locate)}</a></li>
    <li><a href="${health}">API health</a> (${health})</li>
  </ul>
</body>
</html>`);
      return;
    }
    res.json({
      ok: true,
      service: "wpseemol-backend-api",
      stack: "express + prisma + postgresql",
      docs: {
        health: "GET /v1/health",
        healthLegacy: "GET /health",
        authGoogle: "GET /v1/auth/google?level=wpseemol",
        authGoogleCallback: "GET /v1/auth/google/callback",
        authRegister: "POST /v1/auth/register",
        authLogin: "POST /v1/auth/login",
        authMe: "GET /v1/auth/me",
        authProfile:
          "PATCH /v1/auth/profile { firstName, lastName, username, imageUrl, whatsapp, socialLinks, emailPublic, phone, phonePublic, birthDate: YYYY-MM-DD, birthDatePublic }",
        authLogins: "GET /v1/auth/logins",
        authLogout: "POST /v1/auth/logout",
        places: "GET|POST /v1/locate/places · PATCH|DELETE /v1/locate/places/:id",
        placeShare: "POST|DELETE /v1/locate/places/:id/share",
        placeShared: "GET /v1/locate/places/shared/:slug (public)",
        placePhoto: "GET /v1/locate/places/photo/:photoId (public, photosPublic)",
        placePhotos:
          "POST /v1/locate/places/:id/photos (multipart file, width, height) · PUT /v1/locate/places/:id/photos/order · DELETE /v1/locate/places/:id/photos/:photoId",
        placeSend:
          "GET /v1/locate/places/people?q= · POST /v1/locate/places/:id/send · PATCH|DELETE /v1/locate/places/:id/send/:shareId",
        placeInbox:
          "GET /v1/locate/places/inbox · GET /v1/locate/places/inbox/count · POST /v1/locate/places/inbox/seen · DELETE /v1/locate/places/inbox/:shareId",
        tttFriends:
          "GET|POST /v1/tictactoe/friends · POST /v1/tictactoe/friends/:id/accept|decline · DELETE /v1/tictactoe/friends/:id (cancel / unfriend)",
        tttGames:
          "GET|POST /v1/tictactoe/games · GET /v1/tictactoe/games/:id · POST /v1/tictactoe/games/:id/move|undo|resign · GET|POST /v1/tictactoe/play-requests · POST /v1/tictactoe/play-requests/:id/accept|decline · DELETE /v1/tictactoe/play-requests/:id · POST /v1/tictactoe/invites · GET /v1/tictactoe/invites/:token · POST /v1/tictactoe/invites/:token/accept",
        tttPeople:
          "GET /v1/tictactoe/friends/suggestions?limit= (people you may know + mutual friends) · POST /v1/tictactoe/friends/suggestions/:userId/dismiss · GET /v1/tictactoe/users/:userId (public profile)",
        push:
          "GET /v1/push/public-key · POST /v1/push/subscribe { endpoint, keys } · POST /v1/push/unsubscribe { endpoint } · GET /v1/push/status · POST /v1/push/test",
        notifications:
          "GET /v1/notifications/wait?since=<cursor>&wait=0-25 (long poll for the calling app: tictactoe/sudoku notifications, locate shared places → { live, cursor, changed })",
        tttFriendLink:
          "GET /v1/tictactoe/friend-link · POST /v1/tictactoe/friend-link/reset · GET /v1/tictactoe/friend-link/:code (public) · POST /v1/tictactoe/friend-link/:code/accept",
        tttHistory:
          "GET /v1/tictactoe/stats · GET /v1/tictactoe/history?page&pageSize&result&mode&difficulty · POST /v1/tictactoe/games/:id/share · POST /v1/tictactoe/stats/share · GET /v1/tictactoe/shares · GET /v1/tictactoe/shares/:id (public) · DELETE /v1/tictactoe/shares/:id",
        tttNotifications: "GET /v1/tictactoe/notifications?limit= · POST /v1/tictactoe/notifications/read { ids? }",
        sketchProjects:
          "GET|POST /v1/sketch/projects (multipart name, file gzip JSON, thumb) · PUT|PATCH|DELETE /v1/sketch/projects/:id · GET /v1/sketch/projects/:id/file",
        sudoku:
          "GET /v1/sudoku/arena · POST /v1/sudoku/rules-ack · POST /v1/sudoku/games/start · POST /v1/sudoku/games/:id/move|resign · GET /v1/sudoku/users/:userId · GET|POST /v1/sudoku/notifications(/read) · POST /v1/sudoku/winner-ad",
        ads: "GET /v1/ads?exclude=<advertiser>&limit= (random active ads for the shared ad kit)",
        track: "POST /v1/track { app, path } (anonymous page view, 204)",
        adminDashboard:
          "/v1/admin-dashboard/* (admin gate: admin app key + admin session + ADMIN_EMAILS) — GET me · GET stats · GET visits?days=7|30|90 · GET usage?fresh=1 · GET users?q=&role= · PATCH users/:id { disabled } · GET contacts · GET posts · DELETE posts/:id · GET comments · DELETE comments/:id · GET ads?q=&advertiser=&format=&page=&pageSize=12|24|48|96 · POST ads { format: card|poster|banner|text } · POST ads/image (multipart → ad-images) · PATCH ads/:id { active } · DELETE ads/:id · GET games?page&pageSize&mode&status&difficulty&q · GET games/players?page&pageSize&sort=wins|played|winRate|recent&q · GET games/players/:userId · DELETE games/:id · POST games/bulk-delete { ids } · POST games/cleanup { olderThanDays, statuses, dryRun? }",
        uploadKinds: "GET /v1/uploads/kinds",
        uploadByKind:
          "POST /v1/uploads/:kind (user-images|blog-images|blog-category-images|project-images; ad-images is admin only)",
        uploadAvatar: "POST /v1/uploads/avatar → user-images",
        contact: "POST /api/contact",
      },
    });
  });

  app.use("/v1", v1Router);
  // Legacy alias — same handler as /v1/health
  app.use("/health", healthRouter);

  app.post(
    "/api/contact",
    rateLimit({ name: "contact", windowMs: 60 * 60_000, max: 5 }),
    async (req, res) => {
    const parsed = contactSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        ok: false,
        error: parsed.error.issues[0]?.message || "Validation failed.",
        issues: parsed.error.flatten().fieldErrors,
      });
      return;
    }

    const data = parsed.data;

    // Honeypot: pretend success, do not store
    if (data.company && data.company.trim()) {
      res.status(201).json({ ok: true, id: "ignored" });
      return;
    }

    try {
      const row = await prisma.contactInquiry.create({
        data: {
          name: data.name,
          email: data.email,
          subject: data.subject,
          message: data.message,
          projectType: data.projectType || null,
          budget: data.budget || null,
        },
        select: { id: true, createdAt: true },
      });

      res.status(201).json({ ok: true, id: row.id, createdAt: row.createdAt });
    } catch (err) {
      console.error("[contact]", err);
      res.status(500).json({
        ok: false,
        error: "Could not save enquiry. Try again later.",
      });
    }
    },
  );

  app.use((_req, res) => {
    res.status(404).json({ ok: false, error: "Not found" });
  });

  // Body-parser / CORS / thrown route errors: JSON only, never Express's HTML page with a stack trace.
  app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (res.headersSent) {
      next(err);
      return;
    }
    const e = err as { status?: number; statusCode?: number; type?: string; message?: string };
    const status = e.status ?? e.statusCode ?? 500;
    if (e.type === "entity.too.large") {
      res.status(413).json({ ok: false, error: "Request body is too large." });
      return;
    }
    if (e.type === "entity.parse.failed" || e.type === "encoding.unsupported") {
      res.status(400).json({ ok: false, error: "Request body must be valid JSON." });
      return;
    }
    if (e.message?.startsWith("CORS blocked")) {
      res.status(403).json({ ok: false, error: "Origin not allowed." });
      return;
    }
    if (status >= 400 && status < 500) {
      res.status(status).json({ ok: false, error: "Bad request." });
      return;
    }
    console.error("[unhandled]", err);
    res.status(500).json({ ok: false, error: "Something went wrong." });
  });

  return app;
}

const app: Express = createApp();
export default app;
