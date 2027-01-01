import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const rootDir = dirname(fileURLToPath(import.meta.url));
// Prefer in-app copy (Vercel Root Directory = wpseemol); fall back to monorepo scripts/
const { loadEnvFile } = require(
  resolve(
    rootDir,
    existsSync(resolve(rootDir, 'scripts/load-env-file.cjs'))
      ? 'scripts/load-env-file.cjs'
      : '../scripts/load-env-file.cjs',
  ),
);
loadEnvFile(rootDir);

/** @type {import('next').NextConfig} */
const nextConfig = {
    // Vercel Node runtime — App Router SSR / streaming (not static export).
    // Client animations (binary rain, GSAP field) keep running in the browser
    // while pages can use server features (image optimizer, route handlers).
    // GitHub Pages project path, e.g. /me. Empty for Vercel + custom domain.
    basePath: process.env.NEXT_PUBLIC_BASE_PATH || "",
    reactStrictMode: true,
    poweredByHeader: false,
    compress: true,
    images: {
        remotePatterns: [
            { protocol: "https", hostname: "avatars.githubusercontent.com" },
            { protocol: "https", hostname: "opengraph.githubassets.com" },
            { protocol: "https", hostname: "lh3.googleusercontent.com" },
            { protocol: "https", hostname: "**.r2.dev" },
            { protocol: "https", hostname: "**.wpseemol.com" },
            { protocol: "https", hostname: "**.wpseemol.site" },
        ],
    },
    // Apex and www both answered 200; one host must win for search.
    async redirects() {
        return [
            {
                source: "/:path*",
                has: [{ type: "host", value: "wpseemol.com" }],
                destination: "https://www.wpseemol.com/:path*",
                permanent: true,
            },
        ];
    },
};

export default nextConfig;
