import { z } from "zod";

/**
 * Associative upload folders — add new kinds here when needed.
 * Files land under: uploads/<folder>/... (local) or bucket/<folder>/... (R2)
 */
export const UPLOAD_KINDS = {
  "user-images": {
    folder: "user-images",
    label: "User profile photos",
    /** ~100 KB is enough for a square avatar and keeps R2/CDN cost low. */
    maxBytes: 100 * 1024,
  },
  "blog-images": {
    folder: "blog-images",
    label: "Blog post images",
    maxBytes: 5 * 1024 * 1024,
  },
  "blog-category-images": {
    folder: "blog-category-images",
    label: "Blog category images",
    maxBytes: 2 * 1024 * 1024,
  },
  "project-images": {
    folder: "project-images",
    label: "Project / portfolio images",
    maxBytes: 5 * 1024 * 1024,
  },
  "social-images": {
    folder: "social-images",
    label: "Social post images",
    maxBytes: 5 * 1024 * 1024,
  },
  "place-images": {
    folder: "place-images",
    label: "Locate saved-place photos",
    /** Cropped 4:3 JPEG from the Locate photo editor. */
    maxBytes: 500 * 1024,
  },
  "ad-images": {
    folder: "ad-images",
    label: "Ad posters and banners (admin only)",
    maxBytes: 1536 * 1024,
  },
  "sketch-projects": {
    folder: "sketch-projects",
    label: "wpSketch cloud projects (gzip JSON + JPEG thumbnail)",
    /** Vercel caps request bodies at 4.5 MB — file + thumbnail must fit in one request. */
    maxBytes: 4 * 1024 * 1024,
  },
} as const;

/** Kinds only the admin dashboard may upload (`POST /v1/admin-dashboard/ads/image`). */
export const ADMIN_ONLY_UPLOAD_KINDS: readonly UploadKind[] = ["ad-images"];

/** Kinds written only by their own project routes — never through `POST /v1/uploads/:kind`. */
export const ROUTE_ONLY_UPLOAD_KINDS: readonly UploadKind[] = ["sketch-projects"];

export type UploadKind = keyof typeof UPLOAD_KINDS;

export const uploadKindSchema = z.enum(
  Object.keys(UPLOAD_KINDS) as [UploadKind, ...UploadKind[]],
);

export function uploadKindMeta(kind: UploadKind) {
  return UPLOAD_KINDS[kind];
}
