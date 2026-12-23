import type { NextFunction, Response } from "express";
import { isAdminEmail } from "@/lib/roles";
import type { AuthedRequest } from "@/middleware/auth";

/**
 * Admin gate (use after `requireAppLevel("admin")` + `requireAuth`). Every
 * request re-checks, server-side:
 *  - the session was created by the admin Google sign-in (`level=admin`), so a
 *    token from another app can't be replayed here;
 *  - the account's verified Google email is in ADMIN_EMAILS right now (removing
 *    an email locks that person out on their next request, whatever the DB says).
 */
export function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  const auth = req.auth;
  if (!auth || auth.level !== "admin" || auth.user.disabledAt || !isAdminEmail(auth.user.email)) {
    res.status(403).json({ ok: false, error: "Forbidden." });
    return;
  }
  next();
}
