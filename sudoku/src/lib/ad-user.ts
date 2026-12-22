/** Per-app adapter for the shared ad kit. Sudoku has no login, so ads stay generic. */
export function useAdUser(): { photo: string | null; name: string | null } {
  return { photo: null, name: null };
}
