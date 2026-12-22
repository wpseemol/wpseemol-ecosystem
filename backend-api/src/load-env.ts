import { config } from "dotenv";
import { existsSync, watchFile } from "node:fs";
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

  // Hot-reload `.env.dev` in local dev so S3/R2 credential or driver edits apply without restarting pnpm dev
  if (preferredName === ".env.dev" && !process.env.VERCEL) {
    watchFile(preferredPath, { interval: 1000 }, (curr, prev) => {
      if (curr.mtimeMs === prev.mtimeMs) return;
      config({ path: preferredPath, override: true });
      console.log(
        `[backend-api] Reloaded ${preferredName} (STORAGE_DRIVER=${process.env.STORAGE_DRIVER || "auto"})`,
      );
    });
  }
} else if (!existsSync(legacyPath)) {
  console.warn(
    `[backend-api] No ${preferredName} (or .env) found in ${root}`,
  );
}
