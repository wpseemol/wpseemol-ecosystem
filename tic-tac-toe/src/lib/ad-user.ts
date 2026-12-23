"use client";

import { useAuth } from "@/components/AuthProvider";
import { apiFetch, avatarSrc, displayName } from "@/lib/auth";
import type { AdProjectId } from "@/lib/ad-catalog";

/** This app's own product — never advertised to itself. */
export const AD_SELF_PROJECT: AdProjectId = "tictactoe";

/** Per-app adapter for the shared ad kit: who is signed in, if anyone. */
export function useAdUser(): { photo: string | null; name: string | null } {
  const { user } = useAuth();
  return {
    photo: user ? avatarSrc(user) : null,
    name: user ? displayName(user) : null,
  };
}

/** Per-app adapter: loads the shared ad inventory from backend-api (`/v1/ads`). */
export function fetchAdRows(path: string): Promise<{ ads?: unknown[] }> {
  return apiFetch<{ ads?: unknown[] }>(path);
}
