import type { NextFunction, Request, Response } from "express";

function isProductionLock(): boolean {
  const mode = process.env.APP_ENV || process.env.NODE_ENV;
  return mode === "production" || mode === "pro";
}

function lockOrigins(): string[] {
  const raw =
    process.env.API_LOCK_ORIGINS?.trim() ||
    process.env.CORS_ORIGINS?.trim() ||
    process.env.FRONTEND_URL?.trim() ||
    "";
  const list = raw
    .split(",")
    .map((s) => s.trim().replace(/\/+$/, ""))
    .filter(Boolean);
  for (const key of [
    "FRONTEND_URL",
    "FRONTEND_WPSEEMOL_URL",
    "FRONTEND_LOCATE_URL",
    "FRONTEND_TICTACTOE_URL",
    "FRONTEND_ADMIN_URL",
    "FRONTEND_SOCIAL_URL",
    "FRONTEND_SUDOKU_URL",
  ]) {
    const v = process.env[key]?.trim().replace(/\/+$/, "");
    if (v) list.push(v);
  }
  list.push(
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
  );
  return [...new Set(list)];
}

function originFromHeader(raw: string | undefined): string | null {
  if (!raw) return null;
  try {
    return new URL(raw).origin;
  } catch {
    return null;
  }
}

/** Paths that stay public (no site Origin required). */
function isPublicPath(method: string, path: string): boolean {
  if (method === "OPTIONS") return true;
  const normalized = path.replace(/\/+$/, "") || "/";
  if (method === "GET" || method === "HEAD") {
    // Browser-openable: API landing + health
    if (normalized === "/") return true;
    if (normalized === "/v1/health" || normalized === "/health") return true;
    // Google OAuth start + callback are top-level browser navigations (no Origin header)
    if (normalized === "/v1/auth/google" || normalized === "/v1/auth/google/callback") return true;
    // Email invite peek (token in path) before the invitee has a site session
    if (/^\/v1\/tictactoe\/invites\/[^/]+$/.test(normalized)) return true;
    // "Add me" invite landing page renders server-side (who invited you)
    if (/^\/v1\/tictactoe\/friend-link\/[^/]+$/.test(normalized)) return true;
    // Shared tic-tac-toe result / record cards render server-side (link previews)
    if (/^\/v1\/tictactoe\/shares\/[^/]+$/.test(normalized)) return true;
    // Locate share page renders server-side (link previews) without a browser Origin
    if (/^\/v1\/locate\/places\/shared\/[^/]+$/.test(normalized)) return true;
    // Public place photo (photosPublic) — chat image send without a place public link
    if (/^\/v1\/locate\/places\/photo\/[^/]+$/.test(normalized)) return true;
    // Sudoku public profile & arena leaderboard can be fetched server-side
    if (normalized === "/v1/sudoku/arena" || /^\/v1\/sudoku\/users\/[^/]+$/.test(normalized)) return true;
  }
  return false;
}

function requestLooksLikeSite(req: Request, allowed: string[]): boolean {
  const fromOrigin = originFromHeader(req.header("origin") || undefined);
  if (fromOrigin && allowed.includes(fromOrigin)) return true;

  const fromReferer = originFromHeader(req.header("referer") || undefined);
  if (fromReferer && allowed.includes(fromReferer)) return true;

  return false;
}

/**
 * Production: only `/`, health, and OAuth callback are open in a browser.
 * All other routes need Origin/Referer from wpseemol.com / wpseemol.site (and their subdomains).
 * Development: no lock (local curl / tooling).
 */
export function siteLock(req: Request, res: Response, next: NextFunction) {
  if (!isProductionLock()) {
    next();
    return;
  }

  const path = req.path || req.url.split("?")[0] || "/";
  if (isPublicPath(req.method, path)) {
    next();
    return;
  }

  const allowed = lockOrigins();
  if (requestLooksLikeSite(req, allowed)) {
    next();
    return;
  }

  res.status(403).json({ ok: false, error: "Forbidden." });
}
