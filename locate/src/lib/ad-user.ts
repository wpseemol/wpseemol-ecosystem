"use client";

import { useAuth } from "@/components/AuthProvider";
import { displayName } from "@/lib/auth";

/** Per-app adapter for the shared ad kit: who is signed in, if anyone. */
export function useAdUser(): { photo: string | null; name: string | null } {
  const { user } = useAuth();
  return {
    photo: user ? user.imageUrl || user.googleImageUrl || user.image || null : null,
    name: user ? displayName(user) : null,
  };
}
