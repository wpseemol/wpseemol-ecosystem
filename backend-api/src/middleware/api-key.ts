import type { NextFunction, Request, Response } from "express";
import { publicKeyMatches } from "@/lib/api-keys";
import { appLevelFromRequest } from "@/lib/session-cookie";

/**
 * Paths under /v1 that cannot send X-Api-Public-Key (browser redirects / probes).
 * Mounted on v1Router, so paths are relative (e.g. /health not /v1/health).
 */
function isExempt(method: string, path: string): boolean {
  if (method === "OPTIONS") return true;
  const normalized = path.replace(/\/+$/, "") || "/";
  if (method === "GET" || method === "HEAD") {
    if (normalized === "/health") return true;
    // Browser OAuth redirect cannot attach custom headers
    if (normalized === "/auth/google") return true;
    if (normalized === "/auth/google/callback") return true;
  }
  return false;
}

/**
 * Require X-Api-Public-Key matching the calling app (X-App-Level / Origin).
 * Public key is an app gate; user auth stays Bearer / session cookie.
 */
export function requireApiPublicKey(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  const path = req.path || req.url.split("?")[0] || "/";
  if (isExempt(req.method, path)) {
    next();
    return;
  }

  const presented = req.header("x-api-public-key")?.trim() || "";
  if (!presented) {
    res.status(401).json({
      ok: false,
      error: "Missing X-Api-Public-Key header.",
    });
    return;
  }

  let level;
  try {
    level = appLevelFromRequest(req);
  } catch {
    res.status(403).json({ ok: false, error: "Unknown app level." });
    return;
  }

  try {
    if (!publicKeyMatches(level, presented)) {
      res.status(403).json({
        ok: false,
        error: "Invalid X-Api-Public-Key for this app.",
      });
      return;
    }
  } catch (err) {
    console.error("[api-key]", err);
    res.status(503).json({
      ok: false,
      error: "API key validation is not configured.",
    });
    return;
  }

  next();
}
