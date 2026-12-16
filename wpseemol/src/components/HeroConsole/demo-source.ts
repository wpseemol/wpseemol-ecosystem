import site from "@/data/site.json";
import type { Token } from "./types";

export function buildDemoSource(lines: Token[][]): string {
  const body = lines.map((line) => line.map((t) => t.v).join("")).join("\n");
  return `${site.codeSnippet.comment}\n${body}`;
}

export function getDemoTokenLines(): Token[][] {
  return site.codeSnippet.lines as Token[][];
}
