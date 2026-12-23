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

/**
 * Ad layouts: `card` = text + button (+ optional image), `poster` = one image
 * that is the link, `banner` = wide image strip + short line, `text` = text link only.
 */
export const AD_FORMATS = ["card", "poster", "banner", "text"] as const;
export type AdFormat = (typeof AD_FORMATS)[number];

export const adInputSchema = z
  .object({
    advertiser: z.enum(AD_ADVERTISERS),
    kind: z.enum(AD_KINDS).default("tool"),
    design: z.enum(AD_DESIGNS).default("classic"),
    format: z.enum(AD_FORMATS).default("card"),
    label: optionalSafeText("Label", 60),
    headline: safeText("Headline", 120, { min: 2 }),
    body: optionalSafeText("Body", 240),
    cta: optionalSafeText("Button text", 40),
    url: urlOrPath,
    mediaUrl: urlOrPath.optional().nullable(),
    active: z.boolean().default(true),
  })
  .superRefine((ad, ctx) => {
    const needsImage = ad.format === "poster" || ad.format === "banner";
    if (needsImage && !ad.mediaUrl) {
      ctx.addIssue({ code: "custom", path: ["mediaUrl"], message: `A ${ad.format} ad needs an image.` });
    }
    if ((ad.format === "card" || ad.format === "text") && (ad.body ?? "").length < 2) {
      ctx.addIssue({ code: "custom", path: ["body"], message: "Body needs at least 2 characters." });
    }
    if (ad.format === "card" && !ad.cta) {
      ctx.addIssue({ code: "custom", path: ["cta"], message: "Button text is required." });
    }
  })
  .transform((ad) => ({
    ...ad,
    body: ad.body ?? "",
    cta: ad.cta || "Learn more",
    mediaUrl: ad.format === "text" ? null : (ad.mediaUrl ?? null),
  }));

export type AdInput = z.infer<typeof adInputSchema>;

/** Fields the ad kit renders — nothing internal. */
export const publicAdSelect = {
  id: true,
  advertiser: true,
  kind: true,
  design: true,
  format: true,
  label: true,
  headline: true,
  body: true,
  cta: true,
  url: true,
  mediaUrl: true,
} as const;
