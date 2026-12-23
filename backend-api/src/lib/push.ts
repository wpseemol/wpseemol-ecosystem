import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import webpush from "web-push";
import { prisma } from "@/db";

type Vapid = { publicKey: string; privateKey: string; subject: string };

let cached: Vapid | null | undefined;

function isProduction(): boolean {
  const mode = process.env.APP_ENV || process.env.NODE_ENV;
  return mode === "production" || mode === "pro";
}

/**
 * VAPID keys from env (`VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`).
 * Dev without them: one key pair is generated into `.vapid-dev.json` (gitignored).
 * Production without them: push is off.
 */
export function vapidConfig(): Vapid | null {
  if (cached !== undefined) return cached;
  const subject = process.env.VAPID_SUBJECT?.trim() || "mailto:wpseemol@gmail.com";
  const publicKey = process.env.VAPID_PUBLIC_KEY?.trim();
  const privateKey = process.env.VAPID_PRIVATE_KEY?.trim();
  if (publicKey && privateKey) {
    cached = { publicKey, privateKey, subject };
  } else if (!isProduction()) {
    const file = join(process.cwd(), ".vapid-dev.json");
    try {
      if (!existsSync(file)) {
        writeFileSync(file, JSON.stringify(webpush.generateVAPIDKeys()), { mode: 0o600 });
      }
      const keys = JSON.parse(readFileSync(file, "utf8")) as { publicKey: string; privateKey: string };
      cached = { ...keys, subject };
    } catch (err) {
      console.error("[push] dev VAPID keys", err);
      cached = null;
    }
  } else {
    cached = null;
  }
  if (cached) webpush.setVapidDetails(cached.subject, cached.publicKey, cached.privateKey);
  return cached;
}

export type PushPayload = {
  title: string;
  body: string;
  /** Path or absolute URL opened on click */
  url: string;
  /** Same tag replaces an older notification instead of stacking */
  tag?: string;
  icon?: string;
};

/** Send to every subscribed browser of a user; drops subscriptions the push service says are gone. */
export async function sendPush(userId: string, app: string, payload: PushPayload): Promise<number> {
  if (!vapidConfig()) return 0;
  const subs = await prisma.pushSubscription.findMany({ where: { userId, app } });
  let sent = 0;
  await Promise.all(
    subs.map(async (s) => {
      try {
        await webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          JSON.stringify(payload),
          { TTL: 60 * 60 * 24, urgency: "normal" },
        );
        sent++;
        await prisma.pushSubscription.update({ where: { id: s.id }, data: { lastUsedAt: new Date() } });
      } catch (err) {
        const status = (err as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) {
          await prisma.pushSubscription.deleteMany({ where: { id: s.id } });
        } else {
          console.error("[push] send failed", status ?? err);
        }
      }
    }),
  );
  return sent;
}
