import toolsData from "@/data/tools.json";

export type Tool = {
  slug: string;
  name: string;
  tagline: string;
  description: string;
  status: "live" | "beta" | "soon";
  url: string;
  devUrl?: string;
  stack: string[];
  highlights: string[];
  /** Visual preview style inside the scroll stage */
  preview?: "map" | "board" | "feed" | "canvas" | "grid" | "generic";
  /** Optional real screenshot under /public */
  screenshot?: string;
};

/** Env overrides for live tool origins (dev + prod). */
const TOOL_ENV_URL: Record<string, string> = {
  locate: "NEXT_PUBLIC_LOCATE_URL",
  "tic-tac-toe": "NEXT_PUBLIC_TICTACTOE_URL",
  social: "NEXT_PUBLIC_SOCIAL_URL",
  "online-photoshop": "NEXT_PUBLIC_PHOTOSHOP_URL",
  sudoku: "NEXT_PUBLIC_SUDOKU_URL",
};

export function getTools(): Tool[] {
  return toolsData.tools as Tool[];
}

export function getTool(slug: string): Tool | undefined {
  return getTools().find((t) => t.slug === slug);
}

/** Prefer env, then local dev URL in development, else production URL. */
export function toolHref(tool: Tool): string {
  const envKey = TOOL_ENV_URL[tool.slug];
  if (envKey) {
    const fromEnv = process.env[envKey]?.replace(/\/+$/, "");
    if (fromEnv) return fromEnv;
  }
  if (process.env.NODE_ENV !== "production" && tool.devUrl) {
    return tool.devUrl.replace(/\/+$/, "");
  }
  return tool.url.replace(/\/+$/, "");
}
