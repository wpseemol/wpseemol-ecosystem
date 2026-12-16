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
        ],
    },
};

export default nextConfig;
