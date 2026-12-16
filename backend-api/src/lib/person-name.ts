/** Split a full display name into first / optional middle / last. */
export function splitFullName(full: string | null | undefined): {
  firstName: string | null;
  middleName: string | null;
  lastName: string | null;
} {
  const trimmed = (full || "").trim();
  if (!trimmed) {
    return { firstName: null, middleName: null, lastName: null };
  }
  const parts = trimmed.split(/\s+/).filter(Boolean);
  if (parts.length === 1) {
    return { firstName: parts[0], middleName: null, lastName: null };
  }
  if (parts.length === 2) {
    return { firstName: parts[0], middleName: null, lastName: parts[1] };
  }
  return {
    firstName: parts[0],
    middleName: parts.slice(1, -1).join(" "),
    lastName: parts[parts.length - 1],
  };
}

/** Join name parts into a single display string. */
export function composeFullName(
  firstName: string | null | undefined,
  middleName: string | null | undefined,
  lastName: string | null | undefined,
): string | null {
  const full = [firstName, middleName, lastName]
    .map((p) => (p || "").trim())
    .filter(Boolean)
    .join(" ");
  return full || null;
}
