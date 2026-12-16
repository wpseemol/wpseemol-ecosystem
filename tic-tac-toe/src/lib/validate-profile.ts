export function splitFullName(name: string | null | undefined): {
  firstName: string;
  middleName: string;
  lastName: string;
} {
  const parts = (name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) {
    return { firstName: "", middleName: "", lastName: "" };
  }
  if (parts.length === 1) {
    return { firstName: parts[0], middleName: "", lastName: "" };
  }
  if (parts.length === 2) {
    return { firstName: parts[0], middleName: "", lastName: parts[1] };
  }
  return {
    firstName: parts[0],
    middleName: parts.slice(1, -1).join(" "),
    lastName: parts[parts.length - 1],
  };
}

export function validateUsername(raw: string): {
  ok: boolean;
  value: string | null;
  error?: string;
} {
  const value = raw.trim();
  if (!value) return { ok: true, value: null };
  if (value.length < 3 || value.length > 32) {
    return { ok: false, value: null, error: "Username must be 3–32 characters." };
  }
  if (!/^[A-Za-z0-9_]+$/.test(value)) {
    return {
      ok: false,
      value: null,
      error: "Letters, numbers, and underscore only.",
    };
  }
  return { ok: true, value };
}

export function validateNamePart(
  raw: string,
  label: string,
  opts: { required: boolean },
): { ok: boolean; value: string | null; error?: string } {
  const value = raw.trim();
  if (!value) {
    if (opts.required) {
      return { ok: false, value: null, error: `${label} is required.` };
    }
    return { ok: true, value: null };
  }
  if (value.length > 60) {
    return { ok: false, value: null, error: `${label} is too long.` };
  }
  return { ok: true, value };
}
