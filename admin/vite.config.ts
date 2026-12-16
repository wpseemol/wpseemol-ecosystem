import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { resolve } from "node:path";

export default defineConfig(({ mode }) => {
  // Prefer .env.dev / .env.pro over Vite's default .env.[mode]
  const fileEnv = mode === "production" ? "pro" : "dev";
  const env = {
    ...loadEnv(mode, process.cwd(), ""),
    ...loadEnv(fileEnv, process.cwd(), ""),
  };
  return {
    plugins: [react()],
    resolve: {
      alias: { "@": resolve(__dirname, "src") },
    },
    server: { port: 3003 },
    define: {
      "import.meta.env.VITE_API_URL": JSON.stringify(env.VITE_API_URL || ""),
      "import.meta.env.VITE_API_PUBLIC_KEY": JSON.stringify(
        env.VITE_API_PUBLIC_KEY || "",
      ),
    },
  };
});
