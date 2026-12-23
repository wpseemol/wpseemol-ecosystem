import type { AppLevel } from "@prisma/client";
import type { NextFunction, Request, Response } from "express";
import { appLevelFromRequest } from "@/lib/session-cookie";

/**
 * Lock a project router (/v1/<project>/…) to its own frontend. The public key
 * was already checked against this level by requireApiPublicKey.
 */
export function requireAppLevel(...levels: AppLevel[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    let level: AppLevel;
    try {
      level = appLevelFromRequest(req);
    } catch {
      res.status(403).json({ ok: false, error: "Unknown app level." });
      return;
    }
    if (!levels.includes(level)) {
      res.status(403).json({
        ok: false,
        error: "This API is not available to this app.",
      });
      return;
    }
    next();
  };
}
