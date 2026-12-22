"use client";

import { useAuth } from "@/components/AuthProvider";
import { avatarSrc, displayName } from "@/lib/auth";

/** Per-app adapter for the shared ad kit: who is signed in, if anyone. */
export function useAdUser(): { photo: string | null; name: string | null } {
  const { user } = useAuth();
  return {
    photo: user ? avatarSrc(user) : null,
    name: user ? displayName(user) : null,
  };
}
