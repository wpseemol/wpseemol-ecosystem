"use client";

import { useAuth } from "@/components/AuthProvider";
import { avatarSrc, displayName } from "@/lib/auth";
import type { AdProjectId } from "@/lib/ad-catalog";

/** This app's own product — never advertised to itself. */
export const AD_SELF_PROJECT: AdProjectId = "photoshop";

/** Per-app adapter for the shared ad kit: who is signed in, if anyone. */
export function useAdUser(): { photo: string | null; name: string | null } {
  const { user } = useAuth();
  return {
    photo: user ? avatarSrc(user) : null,
    name: user ? displayName(user) : null,
  };
}
