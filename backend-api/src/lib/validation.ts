import type { NextFunction, Request, Response } from "express";
import { z } from "zod";

/**
 * Shared input rules for every route. Prisma already sends values as query
 * parameters (no SQL injection); these keep stored text clean for every place
 * it is shown — React, emails, OG images, chat link previews.
 */

/** Control chars (keeps \t \n \r), zero-width chars and bidi overrides that disguise text. */
const INVISIBLE =
  /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u200B-\u200F\u202A-\u202E\u2060-\u2064\u2066-\u2069\uFEFF]/g;
const MARKUP = /[<>]/;

export function cleanText(value: string, { multiline = false } = {}): string {
  const s = value.normalize("NFC").replace(INVISIBLE, "");
  return (
    multiline
      ? s
          .replace(/\r\n?/g, "\n")
          .replace(/[^\S\n]+/g, " ")
          .replace(/\n{3,}/g, "\n\n")
      : s.replace(/\s+/g, " ")
  ).trim();
}

type TextOpts = { min?: number; multiline?: boolean };

function textRules(label: string, max: number, min: number) {
  return z
    .string()
    .min(min, min <= 1 ? `${label} is required.` : `${label} needs at least ${min} characters.`)
    .max(max, `${label} can be at most ${max} characters.`)
    .refine((s) => !MARKUP.test(s), `${label} can't contain < or >.`);
}

/** Required text: cleaned, length-checked, no `<` / `>`. */
export function safeText(label: string, max: number, opts: TextOpts = {}) {
  return z.preprocess(
    (v) => (typeof v === "string" ? cleanText(v, opts) : v),
    textRules(label, max, opts.min ?? 1),
  );
}

/** Optional text: missing stays undefined, blank becomes null. */
export function optionalSafeText(label: string, max: number, opts: TextOpts = {}) {
  return z.preprocess(
    (v) => (typeof v === "string" ? cleanText(v, opts) || null : v),
    textRules(label, max, 1).nullable().optional(),
  );
}

/** http(s) links only — blocks `javascript:`, `data:`, `file:` and friends. */
export function httpUrl(max = 2000, message = "Use a full link starting with https://") {
  return z
    .string()
    .trim()
    .max(max, `Links can be at most ${max} characters.`)
    .refine((s) => {
      try {
        const u = new URL(s);
        return u.protocol === "https:" || u.protocol === "http:";
      } catch {
        return false;
      }
    }, message);
}

/** Row ids (cuid) and fixed seed ids. */
export const ID_RE = /^[A-Za-z0-9_-]{1,40}$/;
export const idSchema = z.string().regex(ID_RE, "Invalid id.");

/** `router.param(name, rejectBadId)` — malformed ids get 404 before any query runs. */
export function rejectBadId(
  _req: Request,
  res: Response,
  next: NextFunction,
  value: unknown,
) {
  if (typeof value === "string" && ID_RE.test(value)) next();
  else res.status(404).json({ ok: false, error: "Not found." });
}
