import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { NextConfig } from "next";

const require = createRequire(import.meta.url);
const rootDir = dirname(fileURLToPath(import.meta.url));
// Prefer in-app copy (Vercel Root Directory = locate); fall back to monorepo scripts/
const { loadEnvFile } = require(
  resolve(
    rootDir,
    existsSync(resolve(rootDir, "scripts/load-env-file.cjs"))
      ? "scripts/load-env-file.cjs"
      : "../scripts/load-env-file.cjs",
  ),
) as { loadEnvFile: (cwd?: string) => unknown };
loadEnvFile(rootDir);

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
