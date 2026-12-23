import type { AdProjectId } from "@/lib/ad-catalog";

/** This app's own product — never advertised to itself. */
export const AD_SELF_PROJECT: AdProjectId = "sudoku";

/** Per-app adapter for the shared ad kit. Sudoku has no login, so ads stay generic. */
export function useAdUser(): { photo: string | null; name: string | null } {
  return { photo: null, name: null };
}

/**
 * Per-app adapter: loads the shared ad inventory from backend-api (`/v1/ads`).
 * Sudoku has no API login; it reuses the `wpseemol` app level + public key.
 * Without NEXT_PUBLIC_API_URL the kit keeps its built-in creatives.
 */
export async function fetchAdRows(path: string): Promise<{ ads?: unknown[] }> {
  const base = (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/+$/, "");
  if (!base) throw new Error("NEXT_PUBLIC_API_URL is not set");
  const headers = new Headers({ Accept: "application/json", "X-App-Level": "wpseemol" });
  const publicKey = process.env.NEXT_PUBLIC_API_PUBLIC_KEY?.trim();
  if (publicKey) headers.set("X-Api-Public-Key", publicKey);
  const res = await fetch(`${base}${path}`, { headers });
  if (!res.ok) throw new Error(`Ads request failed (${res.status})`);
  return (await res.json()) as { ads?: unknown[] };
}
