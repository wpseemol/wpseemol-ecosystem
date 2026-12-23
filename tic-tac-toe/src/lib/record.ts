import { apiFetch } from "@/lib/auth";
import type { AiDifficulty, Cell, GamePlayer } from "@/lib/ttt";

export type Outcome = "win" | "loss" | "draw";

export type Bucket = { played: number; wins: number; losses: number; draws: number; winRate: number };

export type PlayerRecord = {
  overall: Bucket;
  vsAi: Record<AiDifficulty, Bucket>;
  online: Bucket;
  channel: Bucket;
  currentStreak: { kind: Outcome; count: number } | null;
  bestWinStreak: number;
  fastestWin: number | null;
  hardUnbeaten: boolean;
  recent: Outcome[];
  firstPlayedAt: string | null;
  lastPlayedAt: string | null;
};

export type HistoryGame = {
  id: string;
  mode: "ai" | "pvp" | "ai_channel";
  aiDifficulty: AiDifficulty | null;
  myMark: "X" | "O";
  outcome: Outcome | null;
  winner: string | null;
  board: Cell[];
  winningLine: [number, number, number] | null;
  moves: number;
  opponent: { kind: "ai" | "player"; label: string; player: GamePlayer | null };
  createdAt: string;
  finishedAt: string;
};

export type GameShareData = { game: HistoryGame; owner: GamePlayer | null; overall: Bucket };
export type RecordShareData = { record: PlayerRecord; owner: GamePlayer | null };

export type Share =
  | { id: string; kind: "game"; data: GameShareData; views: number; createdAt: string }
  | { id: string; kind: "record"; data: RecordShareData; views: number; createdAt: string };

export type HistoryFilters = {
  page?: number;
  pageSize?: number;
  result?: Outcome;
  mode?: HistoryGame["mode"];
  difficulty?: AiDifficulty;
};

export const OUTCOME_LABEL: Record<Outcome, string> = { win: "Victory", loss: "Defeat", draw: "Draw" };

export function opponentPhrase(g: Pick<HistoryGame, "mode" | "aiDifficulty" | "opponent">): string {
  if (g.opponent.kind === "ai") {
    const level = g.aiDifficulty ? `${g.aiDifficulty[0].toUpperCase()}${g.aiDifficulty.slice(1)} AI` : "the AI";
    return g.mode === "ai_channel" ? "the channel AI" : level;
  }
  return g.opponent.label;
}

/** "Seemol beat the Hard AI in 5 moves" — one line for titles and share text. */
export function resultSentence(name: string, g: HistoryGame): string {
  const who = opponentPhrase(g);
  const vs = g.opponent.kind === "ai" ? `the ${who.replace(/^the /, "")}` : who;
  if (g.outcome === "win") return `${name} beat ${vs} in ${g.moves} moves`;
  if (g.outcome === "draw") return `${name} held ${vs} to a draw`;
  return `${name} lost to ${vs} after ${g.moves} moves`;
}

export function ownerName(p: GamePlayer | null | undefined): string {
  if (!p) return "A player";
  return p.username || (p.firstName || "").trim() || p.name || "A player";
}

export async function fetchRecord(): Promise<PlayerRecord> {
  return (await apiFetch<{ record: PlayerRecord }>("/v1/tictactoe/stats")).record;
}

export async function fetchHistory(f: HistoryFilters = {}) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(f)) if (v !== undefined) qs.set(k, String(v));
  return apiFetch<{ games: HistoryGame[]; total: number; page: number; pages: number }>(
    `/v1/tictactoe/history${qs.size ? `?${qs}` : ""}`,
  );
}

export type MyShareItem = {
  id: string;
  kind: "game" | "record" | string;
  gameId: string | null;
  summary: string;
  views: number;
  createdAt: string;
};

export async function shareGame(gameId: string): Promise<{ id: string; data?: GameShareData }> {
  const r = await apiFetch<{ share: { id: string; data?: GameShareData } }>(
    `/v1/tictactoe/games/${encodeURIComponent(gameId)}/share`,
    { method: "POST" },
  );
  return r.share;
}

export async function shareRecord(): Promise<string> {
  const r = await apiFetch<{ share: { id: string } }>("/v1/tictactoe/stats/share", { method: "POST" });
  return r.share.id;
}

export async function fetchMyShares(): Promise<MyShareItem[]> {
  const r = await apiFetch<{ shares: MyShareItem[] }>("/v1/tictactoe/shares");
  return r.shares;
}

export async function deleteShare(shareId: string): Promise<void> {
  await apiFetch(`/v1/tictactoe/shares/${encodeURIComponent(shareId)}`, { method: "DELETE" });
}

export function shareUrl(id: string): string {
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  return `${origin}/s/${encodeURIComponent(id)}`;
}

/** Server-side read of a public share (share page + its preview image). */
export async function loadShare(id: string, opts: { preview?: boolean } = {}): Promise<Share | null> {
  const base = (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/+$/, "");
  if (!base || !/^[A-Za-z0-9_-]{8,64}$/.test(id)) return null;
  const headers: Record<string, string> = { Accept: "application/json", "X-App-Level": "tictactoe" };
  const key = process.env.NEXT_PUBLIC_API_PUBLIC_KEY?.trim();
  if (key) headers["X-Api-Public-Key"] = key;
  try {
    const res = await fetch(`${base}/v1/tictactoe/shares/${encodeURIComponent(id)}${opts.preview ? "?preview=1" : ""}`, {
      headers,
      cache: "no-store",
    });
    if (!res.ok) return null;
    return ((await res.json()) as { share: Share }).share;
  } catch {
    return null;
  }
}
