import type { NextFunction, Request, Response } from "express";
import type { AppLevel, User } from "@prisma/client";
import type { AppUserRole } from "@/lib/roles";
import { readSessionCookie } from "@/lib/session-cookie";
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

function requestToken(req: Request): string | null {
  return bearerToken(req) || readSessionCookie(req.header("cookie") || undefined);
}

/** Require Authorization: Bearer <token> or shared session cookie */
export async function requireAuth(
  req: AuthedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const token = requestToken(req);
    if (!token) {
      res.status(401).json({ ok: false, error: "Missing bearer token." });
      return;
    }

    const session = await findSessionUser(token);
    if (!session) {
      res.status(401).json({ ok: false, error: "Invalid or expired session." });
      return;
    }

    req.auth = {
      token,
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
