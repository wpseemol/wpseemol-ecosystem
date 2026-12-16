import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { NextConfig } from "next";

const require = createRequire(import.meta.url);
const rootDir = dirname(fileURLToPath(import.meta.url));
const { loadEnvFile } = require(
  resolve(
    rootDir,
    existsSync(resolve(rootDir, "scripts/load-env-file.cjs"))
      ? "scripts/load-env-file.cjs"
      : "../scripts/load-env-file.cjs",
  ),
) as { loadEnvFile: (cwd?: string) => unknown };
loadEnvFile(rootDir);

// Ensure DATABASE_URL for Prisma when only .env exists
if (!process.env.DATABASE_URL) {
  process.env.DATABASE_URL = "file:./dev.db";
}

const nextConfig: NextConfig = {
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  serverExternalPackages: ["@prisma/client", "prisma"],
};

export default nextConfig;
