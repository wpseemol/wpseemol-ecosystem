import { apiFetch } from "@/lib/auth";
import type { GamePlayer } from "@/lib/ttt";

export type FriendLink = { code: string; uses: number; createdAt: string };

export async function fetchFriendLink(): Promise<FriendLink> {
  return (await apiFetch<{ link: FriendLink }>("/v1/tictactoe/friend-link")).link;
}

export async function resetFriendLink(): Promise<FriendLink> {
  return (await apiFetch<{ link: FriendLink }>("/v1/tictactoe/friend-link/reset", { method: "POST" })).link;
}

export async function acceptFriendLink(code: string) {
  return apiFetch<{ status: "friends" | "already"; friend: GamePlayer }>(
    `/v1/tictactoe/friend-link/${encodeURIComponent(code)}/accept`,
    { method: "POST" },
  );
}

export function friendLinkUrl(code: string): string {
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  return `${origin}/add/${encodeURIComponent(code)}`;
}

/** Server-side: who owns an invite code (landing page + link preview). */
export async function loadFriendLinkOwner(code: string): Promise<GamePlayer | null> {
  const base = (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/+$/, "");
  if (!base || !/^[A-Za-z0-9_-]{8,24}$/.test(code)) return null;
  const headers: Record<string, string> = { Accept: "application/json", "X-App-Level": "tictactoe" };
  const key = process.env.NEXT_PUBLIC_API_PUBLIC_KEY?.trim();
  if (key) headers["X-Api-Public-Key"] = key;
  try {
    const res = await fetch(`${base}/v1/tictactoe/friend-link/${encodeURIComponent(code)}`, { headers, cache: "no-store" });
    if (!res.ok) return null;
    return ((await res.json()) as { from: GamePlayer }).from;
  } catch {
    return null;
  }
}
