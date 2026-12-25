import type { AppLevel } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";
import { prisma } from "@/db";
import { requireAuth, type AuthedRequest } from "@/middleware/auth";
import { rateLimit } from "@/middleware/rate-limit";

/**
 * Shared live-notification channel: `/v1/notifications/...`.
 * Long poll (no WebSockets on Vercel functions): the request stays open until the
 * caller's notifications change or `wait` seconds pass, then the browser asks again.
 * What is watched follows the session's app (`X-App-Level`).
 */
const router: Router = Router();

const CHECK_EVERY_MS = 3_000;

const waitLimit = rateLimit({ name: "notifications-wait", windowMs: 60_000, max: 60 });

const waitSchema = z
  .object({
    since: z
      .string()
      .trim()
      .max(80)
      .regex(/^[A-Za-z0-9._-]*$/, "Invalid cursor.")
      .optional(),
    wait: z.coerce.number().int().finite().min(0).max(25).default(25),
  })
  .strict();

/** Changes whenever something in that app's notification list changes (new, read, removed). */
async function notificationCursor(userId: string, level: AppLevel): Promise<string | null> {
  if (level === "tictactoe" || level === "sudoku") {
    const [unread, total, latest] = await Promise.all([
      prisma.notification.count({ where: { userId, app: level, readAt: null } }),
      prisma.notification.count({ where: { userId, app: level } }),
      prisma.notification.findFirst({
        where: { userId, app: level },
        orderBy: { createdAt: "desc" },
        select: { id: true },
      }),
    ]);
    return `${unread}.${total}.${latest?.id ?? "0"}`;
  }
  if (level === "locate") {
    const visible = { toUserId: userId, fromUser: { disabledAt: null } };
    const [unseen, total, latest] = await Promise.all([
      prisma.placeShare.count({ where: { ...visible, seenAt: null } }),
      prisma.placeShare.count({ where: visible }),
      prisma.placeShare.findFirst({
        where: visible,
        orderBy: { updatedAt: "desc" },
        select: { id: true, updatedAt: true },
      }),
    ]);
    return `${unseen}.${total}.${latest ? `${latest.id}-${latest.updatedAt.getTime()}` : "0"}`;
  }
  return null;
}

/**
 * GET /v1/notifications/wait?since=<cursor>&wait=25
 * → `{ live, cursor, changed }`. `live: false` = this app has no server notifications (stop polling).
 */
router.get("/wait", requireAuth, waitLimit, async (req: AuthedRequest, res) => {
  const parsed = waitSchema.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: parsed.error.issues[0]?.message ?? "Invalid query." });
    return;
  }
  const { since, wait } = parsed.data;
  const userId = req.auth!.user.id;
  const level = req.auth!.level;
  res.setHeader("Cache-Control", "no-store");

  let gone = false;
  res.on("close", () => {
    gone = true;
  });

  try {
    const deadline = Date.now() + wait * 1000;
    let cursor = await notificationCursor(userId, level);
    if (cursor === null) {
      res.json({ ok: true, live: false, cursor: null, changed: false });
      return;
    }
    while (cursor === since && !gone && Date.now() + CHECK_EVERY_MS <= deadline) {
      await new Promise((r) => setTimeout(r, CHECK_EVERY_MS));
      if (gone) return;
      cursor = await notificationCursor(userId, level);
    }
    if (gone) return;
    res.json({ ok: true, live: true, cursor, changed: cursor !== since });
  } catch (err) {
    console.error("[notifications/wait]", err);
    if (!gone) res.status(500).json({ ok: false, error: "Could not check notifications." });
  }
});

export default router;
