import type { NextFunction, Response } from "express";
import { prisma } from "@/db";
import { isAdminEmail } from "@/lib/roles";
import type { AuthedRequest } from "@/middleware/auth";

/**
 * Admin gate (use after `requireAppLevel("admin")` + `requireAuth`). Every
 * request re-checks, server-side:
 *  - the session was created by the admin sign-in (`level=admin`), so a token
 *    from another app can't be replayed here;
 *  - the account is linked to Google (its email was verified by Google — a
 *    password account registered with an admin's address never passes);
 *  - that email is in ADMIN_EMAILS right now (removing an email locks the
 *    person out on their next request, whatever the DB `role` says).
 */
export async function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  const forbid = () => res.status(403).json({ ok: false, error: "Forbidden." });
  const auth = req.auth;
  if (!auth || auth.level !== "admin" || auth.user.disabledAt || !isAdminEmail(auth.user.email)) {
    forbid();
    return;
  }
  try {
    const user = await prisma.user.findUnique({
      where: { id: auth.user.id },
      select: { googleId: true, email: true, disabledAt: true },
    });
    if (!user?.googleId || user.disabledAt || !isAdminEmail(user.email)) {
      forbid();
      return;
    }
    next();
  } catch (err) {
    console.error("[admin gate]", err);
    res.status(500).json({ ok: false, error: "Auth check failed." });
  }
}
