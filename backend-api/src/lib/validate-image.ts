import { uploadKindMeta, type UploadKind } from "@/lib/upload-kinds";

export const IMAGE_MIMES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
] as const;

export type ImageMime = (typeof IMAGE_MIMES)[number];

const MIME_SET = new Set<string>(IMAGE_MIMES);

/** Profile avatars are always saved as JPEG from the client. */
export const USER_IMAGE_MIMES = ["image/jpeg"] as const;

export function sniffImageMime(buf: Buffer): ImageMime | null {
  if (buf.length < 12) return null;

  // JPEG
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return "image/jpeg";
  }
  // PNG
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47
  ) {
    return "image/png";
  }
  // GIF
  if (
    buf[0] === 0x47 &&
    buf[1] === 0x49 &&
    buf[2] === 0x46 &&
    buf[3] === 0x38 &&
    (buf[4] === 0x37 || buf[4] === 0x39) &&
    buf[5] === 0x61
  ) {
    return "image/gif";
  }
  // WEBP (RIFF....WEBP)
  if (
    buf[0] === 0x52 &&
    buf[1] === 0x49 &&
    buf[2] === 0x46 &&
    buf[3] === 0x46 &&
    buf[8] === 0x57 &&
    buf[9] === 0x45 &&
    buf[10] === 0x42 &&
    buf[11] === 0x50
  ) {
    return "image/webp";
  }

  return null;
}

export type ImageValidationOk = {
  ok: true;
  mime: ImageMime;
  size: number;
};

export type ImageValidationErr = {
  ok: false;
  error: string;
};

/**
 * Validate uploaded image bytes + declared mime against kind limits.
 */
export function validateUploadedImage(opts: {
  kind: UploadKind;
  buffer: Buffer;
  declaredMime?: string | null;
}): ImageValidationOk | ImageValidationErr {
  const meta = uploadKindMeta(opts.kind);
  const size = opts.buffer.byteLength;

  if (size <= 0) {
    return { ok: false, error: "Empty file." };
  }
  if (size > meta.maxBytes) {
    return {
      ok: false,
      error: `File too large for ${opts.kind} (max ${Math.round(meta.maxBytes / 1024)} KB).`,
    };
  }

  const sniffed = sniffImageMime(opts.buffer);
  if (!sniffed) {
    return {
      ok: false,
      error: "File is not a valid JPEG, PNG, WebP, or GIF image.",
    };
  }

  const allowed =
    opts.kind === "user-images"
      ? new Set<string>(USER_IMAGE_MIMES)
      : MIME_SET;

  if (!allowed.has(sniffed)) {
    return {
      ok: false,
      error:
        opts.kind === "user-images"
          ? "Profile photos must be JPEG (use Save for web)."
          : "Only JPEG, PNG, WebP, or GIF images are allowed.",
    };
  }

  const declared = (opts.declaredMime || "").toLowerCase().trim();
  if (declared && MIME_SET.has(declared) && declared !== sniffed) {
    return {
      ok: false,
      error: "File type does not match contents.",
    };
  }

  return { ok: true, mime: sniffed, size };
}

export function isAllowedImageMime(mime: string): boolean {
  return MIME_SET.has(mime);
}
