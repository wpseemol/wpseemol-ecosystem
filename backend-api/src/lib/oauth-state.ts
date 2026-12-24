import { createHmac, timingSafeEqual } from "node:crypto";
import type { AppLevel } from "@prisma/client";

function secret(): string {
  const s = process.env.AUTH_SECRET || process.env.GOOGLE_CLIENT_SECRET;
  if (!s) {
    throw new Error("AUTH_SECRET (or GOOGLE_CLIENT_SECRET) is required for OAuth state.");
  }
  return s;
}

function sign(payload: string): string {
  return createHmac("sha256", secret()).update(payload).digest("base64url");
}

/** Frontends that share another app's level but need login to return to themselves. */
export const RETURN_APPS = ["sketch"] as const;
export type ReturnApp = (typeof RETURN_APPS)[number];

/** Create a short-lived signed OAuth state (CSRF + level + optional return app). */
export function createOAuthState(level: AppLevel, app?: ReturnApp): string {
  const body = Buffer.from(
    JSON.stringify(app ? { level, app, t: Date.now() } : { level, t: Date.now() }),
    "utf8",
  ).toString("base64url");
  return `${body}.${sign(body)}`;
}

export function parseOAuthState(
  state: string,
): { level: AppLevel; app?: ReturnApp } | null {
  const [body, sig] = state.split(".");
  if (!body || !sig) return null;

  const expected = sign(body);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;

  try {
    const raw = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as {
      level?: string;
      app?: string;
      t?: number;
    };
    if (
      raw.level !== "locate" &&
      raw.level !== "wpseemol" &&
      raw.level !== "tictactoe" &&
      raw.level !== "admin" &&
      raw.level !== "social" &&
      raw.level !== "sudoku"
    ) {
      return null;
    }
    if (typeof raw.t !== "number" || Date.now() - raw.t > 15 * 60 * 1000) {
      return null;
    }
    const app = RETURN_APPS.find((a) => a === raw.app);
    return app ? { level: raw.level, app } : { level: raw.level };
  } catch {
    return null;
  }
}
