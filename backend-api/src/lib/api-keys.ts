import { createHmac, timingSafeEqual } from "node:crypto";
import type { AppLevel } from "@prisma/client";

const OVERRIDE_ENV: Record<AppLevel, string> = {
  wpseemol: "API_PUBLIC_KEY_WPSEEMOL",
  locate: "API_PUBLIC_KEY_LOCATE",
  tictactoe: "API_PUBLIC_KEY_TICTACTOE",
  admin: "API_PUBLIC_KEY_ADMIN",
  social: "API_PUBLIC_KEY_SOCIAL",
  sudoku: "API_PUBLIC_KEY_SUDOKU",
};

/** Normalize APP_ENV / NODE_ENV for key derivation (dev vs prod must differ). */
export function apiKeyEnv(): string {
  const raw = (
    process.env.APP_ENV?.trim() ||
    process.env.NODE_ENV?.trim() ||
    "development"
  ).toLowerCase();
  if (raw === "pro" || raw === "production") return "production";
  return "development";
}

function apiSecretKey(): string {
  return process.env.API_SECRET_KEY?.trim() || "";
}

function isProductionBoot(): boolean {
  const mode = process.env.APP_ENV || process.env.NODE_ENV;
  return mode === "production" || mode === "pro";
}

/** Fail fast in production when the server secret is missing. */
export function assertApiSecretConfigured(): void {
  if (!isProductionBoot()) return;
  if (apiSecretKey()) return;
  throw new Error(
    "[backend-api] API_SECRET_KEY is required in production (.env.pro).",
  );
}

/**
 * Expected public key for an app: env override, or
 * `pk_` + first 32 hex of HMAC-SHA256(API_SECRET_KEY, "v1:" + level + ":" + env).
 */
export function expectedPublicKey(level: AppLevel): string {
  const override = process.env[OVERRIDE_ENV[level]]?.trim();
  if (override) return override;

  const secret = apiSecretKey();
  if (!secret) {
    throw new Error(
      "[backend-api] API_SECRET_KEY is not set; cannot derive public keys.",
    );
  }

  const digest = createHmac("sha256", secret)
    .update(`v1:${level}:${apiKeyEnv()}`, "utf8")
    .digest("hex")
    .slice(0, 32);
  return `pk_${digest}`;
}

/** Timing-safe compare of presented public key vs expected for that app. */
export function publicKeyMatches(level: AppLevel, presented: string): boolean {
  const expected = expectedPublicKey(level);
  const a = Buffer.from(presented, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export const API_PUBLIC_KEY_LEVELS: AppLevel[] = [
  "wpseemol",
  "locate",
  "tictactoe",
  "admin",
  "social",
  "sudoku",
];
