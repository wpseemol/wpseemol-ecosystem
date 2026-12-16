import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { NextConfig } from "next";

const require = createRequire(import.meta.url);
const rootDir = dirname(fileURLToPath(import.meta.url));
const { loadEnvFile } = require(
  resolve(rootDir, "../scripts/load-env-file.cjs"),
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
