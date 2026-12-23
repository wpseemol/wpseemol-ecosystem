import type { NextFunction, Request, Response } from "express";
import type { AppLevel, User } from "@prisma/client";
import type { AppUserRole } from "@/lib/roles";
import {
  appLevelFromRequest,
  readSessionCookieForLevel,
} from "@/lib/session-cookie";
import { findSessionUser, type AuthUser, publicUser } from "@/lib/session";

export type AuthedRequest = Request & {
  auth?: {
    token: string;
    user: AuthUser;
    level: AppLevel;
    sessionId: string;
  };
};

function bearerToken(req: Request): string | null {
  const header = req.header("authorization");
  if (!header) return null;
  const [kind, token] = header.split(/\s+/);
  if (!kind || kind.toLowerCase() !== "bearer" || !token) return null;
  return token.trim();
}

function requestToken(req: Request): { token: string; preferLevel: AppLevel } | null {
  const level = appLevelFromRequest(req);
  const bearer = bearerToken(req);
  if (bearer) return { token: bearer, preferLevel: level };

  const cookieToken = readSessionCookieForLevel(
    req.header("cookie") || undefined,
    level,
  );
  if (cookieToken) return { token: cookieToken, preferLevel: level };
  return null;
}

/** Require Bearer token or this app's session cookie (not the other app's). */
export async function requireAuth(
  req: AuthedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const found = requestToken(req);
    if (!found) {
      res.status(401).json({ ok: false, error: "Missing bearer token." });
      return;
    }

    const session = await findSessionUser(found.token);
    if (!session) {
      res.status(401).json({ ok: false, error: "Invalid or expired session." });
      return;
    }

    // Cookie auth must match the calling app; bearer may be either level
    // but we still record the session's own level for logout scoping.
    if (!bearerToken(req) && session.level !== found.preferLevel) {
      res.status(401).json({ ok: false, error: "Invalid or expired session." });
      return;
    }

    req.auth = {
      token: found.token,
      user: publicUser(session.user as User),
      level: session.level,
      sessionId: session.id,
    };
    next();
  } catch (err) {
    console.error("[auth]", err);
    res.status(500).json({ ok: false, error: "Auth check failed." });
  }
}

/** Attach `req.auth` when a valid session is present; continue anonymously otherwise. */
export async function optionalAuth(
  req: AuthedRequest,
  _res: Response,
  next: NextFunction,
) {
  try {
    const found = requestToken(req);
    if (!found) {
      next();
      return;
    }
    const session = await findSessionUser(found.token);
    if (!session) {
      next();
      return;
    }
    if (!bearerToken(req) && session.level !== found.preferLevel) {
      next();
      return;
    }
    req.auth = {
      token: found.token,
      user: publicUser(session.user as User),
      level: session.level,
      sessionId: session.id,
    };
    next();
  } catch {
    next();
  }
}

/** Require one of the given roles (use after `requireAuth`). */
export function requireRole(...roles: AppUserRole[]) {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    const role = req.auth?.user.role;
    if (!role || !roles.includes(role as AppUserRole)) {
      res.status(403).json({ ok: false, error: "Forbidden." });
      return;
    }
    next();
  };
}
