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
};

export function getTools(): Tool[] {
  return toolsData.tools as Tool[];
}

export function getTool(slug: string): Tool | undefined {
  return getTools().find((t) => t.slug === slug);
}

/** Prefer env, then local dev URL in development, else production URL. */
export function toolHref(tool: Tool): string {
  if (tool.slug === "locate") {
    const fromEnv = process.env.NEXT_PUBLIC_LOCATE_URL?.replace(/\/+$/, "");
    if (fromEnv) return fromEnv;
  }
  if (tool.slug === "tic-tac-toe") {
    const fromEnv = process.env.NEXT_PUBLIC_TICTACTOE_URL?.replace(/\/+$/, "");
    if (fromEnv) return fromEnv;
  }
  if (process.env.NODE_ENV !== "production" && tool.devUrl) {
    return tool.devUrl.replace(/\/+$/, "");
  }
  return tool.url.replace(/\/+$/, "");
}
