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

// Always point Prisma at the package prisma/dev.db (never a stray ./dev.db).
process.env.DATABASE_URL = `file://${resolve(rootDir, "prisma/dev.db")}`;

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
