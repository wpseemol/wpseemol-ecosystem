import type { NextFunction, Request, Response } from "express";
import type { AuthedRequest } from "@/middleware/auth";

type Bucket = { count: number; resetAt: number };

/**
 * Fixed-window limiter keyed by signed-in user (falls back to IP). In-memory,
 * so limits are per API instance — a guard against abuse, not billing.
 */
export function rateLimit(opts: { name: string; windowMs: number; max: number }) {
  const buckets = new Map<string, Bucket>();

  return (req: Request, res: Response, next: NextFunction) => {
    const now = Date.now();
    const who = (req as AuthedRequest).auth?.user.id || req.ip || "anon";
    const key = `${opts.name}:${who}`;

    if (buckets.size > 10_000) {
      for (const [k, b] of buckets) if (b.resetAt <= now) buckets.delete(k);
    }

    let bucket = buckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      bucket = { count: 0, resetAt: now + opts.windowMs };
      buckets.set(key, bucket);
    }
    bucket.count += 1;

    if (bucket.count > opts.max) {
      const retry = Math.ceil((bucket.resetAt - now) / 1000);
      res.setHeader("Retry-After", String(retry));
      res.status(429).json({
        ok: false,
        error: `Too many requests — try again in ${retry < 60 ? `${retry}s` : `${Math.ceil(retry / 60)} min`}.`,
      });
      return;
    }
    next();
  };
}
