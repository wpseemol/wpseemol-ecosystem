import type { AdProjectId } from "@/lib/ad-catalog";

/** This app's own product — never advertised to itself. */
export const AD_SELF_PROJECT: AdProjectId = "sudoku";

/** Per-app adapter for the shared ad kit. Sudoku has no login, so ads stay generic. */
export function useAdUser(): { photo: string | null; name: string | null } {
  return { photo: null, name: null };
}
