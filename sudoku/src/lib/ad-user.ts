"use client";

import { useAuth } from "@/components/AuthProvider";
import type { AdProjectId } from "@/lib/ad-catalog";
import { apiFetch, avatarSrc, displayName } from "@/lib/auth";

/** This app's own product — never advertised to itself. */
export const AD_SELF_PROJECT: AdProjectId = "sudoku";

export function useAdUser(): { photo: string | null; name: string | null } {
  const { user } = useAuth();
  if (!user) return { photo: null, name: null };
  return { photo: avatarSrc(user), name: displayName(user) };
}

export async function fetchAdRows(path: string): Promise<{ ads?: unknown[] }> {
  return apiFetch<{ ads?: unknown[] }>(path);
}
