import { config } from "dotenv";
import { existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const mode = process.env.APP_ENV || process.env.NODE_ENV;
const preferred =
  mode === "production" || mode === "pro" ? ".env.pro" : ".env.dev";

const candidates = [resolve(root, preferred), resolve(root, ".env")];
const path = candidates.find((p) => existsSync(p));

if (path) {
  config({ path, override: false });
}
