/**
 * Print derived (or overridden) API public keys for the current env file.
 *
 * Usage:
 *   node --env-file=.env.dev --import tsx scripts/print-api-keys.ts
 *   node --env-file=.env.pro --import tsx scripts/print-api-keys.ts
 *   pnpm print-api-keys
 */
import { createHmac } from "node:crypto";

type Level = "wpseemol" | "locate" | "tictactoe";

const OVERRIDE: Record<Level, string> = {
  wpseemol: "API_PUBLIC_KEY_WPSEEMOL",
  locate: "API_PUBLIC_KEY_LOCATE",
  tictactoe: "API_PUBLIC_KEY_TICTACTOE",
};

const LEVELS: Level[] = ["wpseemol", "locate", "tictactoe"];

function apiKeyEnv(): string {
  const raw = (
    process.env.APP_ENV?.trim() ||
    process.env.NODE_ENV?.trim() ||
    "development"
  ).toLowerCase();
  if (raw === "pro" || raw === "production") return "production";
  return "development";
}

function expectedPublicKey(level: Level): string {
  const override = process.env[OVERRIDE[level]]?.trim();
  if (override) return override;

  const secret = process.env.API_SECRET_KEY?.trim() || "";
  if (!secret) {
    throw new Error(
      "API_SECRET_KEY is not set. Load .env.dev or .env.pro (see --env-file).",
    );
  }

  const digest = createHmac("sha256", secret)
    .update(`v1:${level}:${apiKeyEnv()}`, "utf8")
    .digest("hex")
    .slice(0, 32);
  return `pk_${digest}`;
}

const env = apiKeyEnv();
const secretSet = Boolean(process.env.API_SECRET_KEY?.trim());

console.log(`# API public keys (env=${env}, secret=${secretSet ? "set" : "MISSING"})`);
console.log("# Paste into each app's .env.dev / .env.pro as NEXT_PUBLIC_API_PUBLIC_KEY");
console.log("");

for (const level of LEVELS) {
  const key = expectedPublicKey(level);
  const via = process.env[OVERRIDE[level]]?.trim() ? "override" : "derived";
  console.log(`${level}=${key}  # ${via}`);
}
