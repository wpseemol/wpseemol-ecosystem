import { z } from "zod";
import { optionalSafeText, safeText } from "@/lib/validation";

/** Advertisers the shared ad kit knows (ecosystem apps + partners). */
export const AD_ADVERTISERS = [
  "wpseemol",
  "tictactoe",
  "locate",
  "sudoku",
  "social",
  "photoshop",
  "api",
  "khulnawash",
  "devjoo",
  "sellylo",
] as const;

export const AD_KINDS = ["tool", "portfolio", "package", "hire", "partner"] as const;

/** Visual design families — must match the shared ad kit `gads--pat-*` styles. */
export const AD_DESIGNS = [
  "classic",
  "bold",
  "minimal",
  "urgency",
  "social-proof",
  "feature",
  "price",
  "question",
  "howto",
  "launch",
  "gif",
  "portrait",
  "split",
  "chip",
  "night",
  "signal",
  "compact",
  "story",
  "metric",
  "invite",
] as const;

const urlOrPath = z
  .string()
  .trim()
  .min(1)
  .max(500)
  .refine((v) => /^\/(?![/\\])\S*$/.test(v) || /^https:\/\/[^\s]+$/i.test(v), {
    message: "Use an https:// URL or a path starting with /",
  });

export const adInputSchema = z.object({
  advertiser: z.enum(AD_ADVERTISERS),
  kind: z.enum(AD_KINDS).default("tool"),
  design: z.enum(AD_DESIGNS).default("classic"),
  label: optionalSafeText("Label", 60),
  headline: safeText("Headline", 120, { min: 2 }),
  body: safeText("Body", 240, { min: 2 }),
  cta: safeText("Button text", 40),
  url: urlOrPath,
  mediaUrl: urlOrPath.optional().nullable(),
  active: z.boolean().default(true),
});

export type AdInput = z.infer<typeof adInputSchema>;

/** Fields the ad kit renders — nothing internal. */
export const publicAdSelect = {
  id: true,
  advertiser: true,
  kind: true,
  design: true,
  label: true,
  headline: true,
  body: true,
  cta: true,
  url: true,
  mediaUrl: true,
} as const;
