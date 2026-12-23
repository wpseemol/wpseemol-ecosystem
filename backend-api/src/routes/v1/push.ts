import { Router } from "express";
import { z } from "zod";
import { prisma } from "@/db";
import { sendPush, vapidConfig } from "@/lib/push";
import { requireAuth, type AuthedRequest } from "@/middleware/auth";
import { rateLimit } from "@/middleware/rate-limit";

/** Shared Web Push API: `/v1/push/...` — the subscription belongs to the session's app. */
const router: Router = Router();

const subscribeLimit = rateLimit({ name: "push-subscribe", windowMs: 10 * 60_000, max: 30 });
const testLimit = rateLimit({ name: "push-test", windowMs: 10 * 60_000, max: 5 });

/**
 * The API POSTs to the endpoint later, so only real browser push services are
 * accepted (no requests to internal or arbitrary hosts).
 */
const PUSH_HOSTS = [
  /^fcm\.googleapis\.com$/,
  /^android\.googleapis\.com$/,
  /^updates\.push\.services\.mozilla\.com$/,
  /^[a-z0-9-]+\.push\.services\.mozilla\.com$/,
  /^web\.push\.apple\.com$/,
  /^[a-z0-9-]+\.push\.apple\.com$/,
  /^[a-z0-9-]+\.notify\.windows\.com$/,
];

const endpointSchema = z
  .string()
  .trim()
  .max(1000)
  .refine((v) => {
    try {
      const u = new URL(v);
      return u.protocol === "https:" && !u.port && PUSH_HOSTS.some((re) => re.test(u.hostname));
    } catch {
      return false;
    }
  }, "Unsupported push endpoint.");

const keySchema = (max: number) => z.string().trim().min(8).max(max).regex(/^[A-Za-z0-9_-]+=*$/, "Invalid key.");

const subscribeSchema = z
  .object({
    endpoint: endpointSchema,
    keys: z.object({ p256dh: keySchema(200), auth: keySchema(100) }).strict(),
    expirationTime: z.number().nullable().optional(),
  })
  .strict();

/** GET /v1/push/public-key — VAPID public key for `pushManager.subscribe`. */
router.get("/public-key", (_req, res) => {
  const cfg = vapidConfig();
  res.json({ ok: true, enabled: Boolean(cfg), publicKey: cfg?.publicKey ?? null });
});

/** POST /v1/push/subscribe — save this browser for the signed-in user (moves it if another user had it). */
router.post("/subscribe", requireAuth, subscribeLimit, async (req: AuthedRequest, res) => {
  if (!vapidConfig()) {
    res.status(503).json({ ok: false, error: "Push notifications are not configured." });
    return;
  }
  const parsed = subscribeSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: parsed.error.issues[0]?.message || "Invalid subscription." });
    return;
  }
  const me = req.auth!.user.id;
  const app = req.auth!.level;
  const { endpoint, keys } = parsed.data;
  const userAgent = (req.header("user-agent") || "").slice(0, 300) || null;
  await prisma.pushSubscription.upsert({
    where: { endpoint },
    create: { userId: me, app, endpoint, p256dh: keys.p256dh, auth: keys.auth, userAgent },
    update: { userId: me, app, p256dh: keys.p256dh, auth: keys.auth, userAgent, lastUsedAt: new Date() },
  });
  res.status(201).json({ ok: true });
});

/** POST /v1/push/unsubscribe — { endpoint } (logout / turning push off on this device). */
router.post("/unsubscribe", requireAuth, async (req: AuthedRequest, res) => {
  const parsed = z.object({ endpoint: z.string().trim().max(1000) }).strict().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: "Send { endpoint }." });
    return;
  }
  const { count } = await prisma.pushSubscription.deleteMany({
    where: { endpoint: parsed.data.endpoint, userId: req.auth!.user.id },
  });
  res.json({ ok: true, removed: count });
});

/** GET /v1/push/status — how many devices get this app's pushes. */
router.get("/status", requireAuth, async (req: AuthedRequest, res) => {
  const devices = await prisma.pushSubscription.count({
    where: { userId: req.auth!.user.id, app: req.auth!.level },
  });
  res.json({ ok: true, enabled: Boolean(vapidConfig()), devices });
});

/** POST /v1/push/test — send yourself a test notification. */
router.post("/test", requireAuth, testLimit, async (req: AuthedRequest, res) => {
  const sent = await sendPush(req.auth!.user.id, req.auth!.level, {
    title: "Notifications are on",
    body: "You'll get friend requests and challenges here.",
    url: "/friends",
    tag: "push-test",
  });
  res.json({ ok: true, sent });
});

export default router;
