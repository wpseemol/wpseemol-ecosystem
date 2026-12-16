import { config } from "dotenv";
import { existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

/**
 * Load env for backend-api.
 * Prefer `.env.dev` (local) or `.env.pro` (production).
 * Always override empty/stale values from a legacy `.env`.
 */
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const mode = process.env.APP_ENV || process.env.NODE_ENV;
const preferredName =
  mode === "production" || mode === "pro" ? ".env.pro" : ".env.dev";

const legacyPath = resolve(root, ".env");
const preferredPath = resolve(root, preferredName);

if (existsSync(legacyPath)) {
  config({ path: legacyPath, override: false });
}

if (existsSync(preferredPath)) {
  // Win over empty GOOGLE_* in legacy `.env` or a stale process env
  config({ path: preferredPath, override: true });
} else if (!existsSync(legacyPath)) {
  console.warn(
    `[backend-api] No ${preferredName} (or .env) found in ${root}`,
  );
}
