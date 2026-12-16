/** Client-side profile + avatar validation (mirrors backend rules). */

export const PROFILE_SOURCE = {
  /** Raw pick from disk/camera before Save for web. */
  maxBytes: 8 * 1024 * 1024,
  accept: [
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/gif",
  ] as const,
  acceptAttr: "image/jpeg,image/png,image/webp,image/gif",
} as const;

export const PROFILE_UPLOAD = {
  /** Final JPEG after crop/compress — matches API user-images. */
  maxBytes: 100 * 1024,
  accept: ["image/jpeg"] as const,
  mime: "image/jpeg",
} as const;

const USERNAME_RE = /^[a-zA-Z0-9_]+$/;

export function splitFullName(full: string | null | undefined): {
  firstName: string;
  middleName: string;
  lastName: string;
} {
  const parts = (full || "").trim().split(/\s+/).filter(Boolean);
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
    return {
      ok: false,
      value: null,
      error: `${label} must be at most 60 characters.`,
    };
  }
  return { ok: true, value };
}

export function validateUsername(raw: string): {
  ok: boolean;
  value: string | null;
  error?: string;
} {
  const value = raw.trim();
  if (!value) return { ok: true, value: null };
  if (value.length < 3) {
    return {
      ok: false,
      value: null,
      error: "Username must be at least 3 characters.",
    };
  }
  if (value.length > 32) {
    return {
      ok: false,
      value: null,
      error: "Username must be at most 32 characters.",
    };
  }
  if (!USERNAME_RE.test(value)) {
    return {
      ok: false,
      value: null,
      error: "Use letters, numbers, and underscores only.",
    };
  }
  return { ok: true, value };
}

export function validateProfileSourceFile(file: File): string | null {
  if (!file) return "No file selected.";
  if (file.size <= 0) return "Empty file.";
  if (file.size > PROFILE_SOURCE.maxBytes) {
    return `Image is too large to open (max ${Math.round(PROFILE_SOURCE.maxBytes / (1024 * 1024))} MB).`;
  }
  const mime = (file.type || "").toLowerCase();
  if (
    mime &&
    !(PROFILE_SOURCE.accept as readonly string[]).includes(mime)
  ) {
    return "Use a JPEG, PNG, WebP, or GIF image.";
  }
  // Some OS leave type empty — still try to load; Save for web will fail if invalid.
  return null;
}

export function validateProfileUploadFile(file: File): string | null {
  if (!file) return "No file to upload.";
  if (file.size <= 0) return "Empty file.";
  if (file.size > PROFILE_UPLOAD.maxBytes) {
    return `Photo must be under ${Math.round(PROFILE_UPLOAD.maxBytes / 1024)} KB.`;
  }
  const mime = (file.type || "").toLowerCase();
  if (mime && mime !== PROFILE_UPLOAD.mime) {
    return "Upload must be a JPEG (Save for web).";
  }
  if (!/\.jpe?g$/i.test(file.name) && mime !== PROFILE_UPLOAD.mime) {
    return "Upload must be a JPEG file.";
  }
  return null;
}

export function formatBytesShort(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
