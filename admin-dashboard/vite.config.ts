import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

function loadPairEnv() {
  const mode = process.env.APP_ENV || process.env.NODE_ENV;
  const name =
    mode === "production" || mode === "pro" ? ".env.pro" : ".env.dev";
  const path = resolve(__dirname, name);
  const out: Record<string, string> = {};
  if (!existsSync(path)) return out;
  for (const line of readFileSync(path, "utf8").split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    out[key] = value;
    if (process.env[key] === undefined) process.env[key] = value;
  }
  return out;
}

const fileEnv = loadPairEnv();

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { "@": resolve(__dirname, "src") },
  },
  server: { port: 3003 },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes("node_modules")) return undefined;
          if (/[\\/](react|react-dom|scheduler|react-router|react-router-dom)[\\/]/.test(id)) return "react";
          if (/[\\/](@reduxjs|react-redux|redux|immer|reselect)[\\/]/.test(id)) return "redux";
          if (/[\\/](radix-ui|@radix-ui)[\\/]/.test(id)) return "radix";
          return undefined;
        },
      },
    },
  },
  define: {
    "import.meta.env.VITE_API_URL": JSON.stringify(
      fileEnv.VITE_API_URL || process.env.VITE_API_URL || "",
    ),
    "import.meta.env.VITE_API_PUBLIC_KEY": JSON.stringify(
      fileEnv.VITE_API_PUBLIC_KEY || process.env.VITE_API_PUBLIC_KEY || "",
    ),
    "import.meta.env.VITE_SITE_URL": JSON.stringify(
      fileEnv.VITE_SITE_URL || process.env.VITE_SITE_URL || "",
    ),
  },
});
