import {
  AD_PATTERNS,
  adProjects,
  projectBaseUrl,
  type AdPattern,
  type AdProjectId,
} from "@/lib/ad-catalog";
import type { BrandCreative } from "@/lib/ad-factory";
import { AD_SELF_PROJECT, fetchAdRows } from "@/lib/ad-user";

/** One ad as stored in backend-api (`GET /v1/ads`). Managed in admin-dashboard. */
export type AdRow = {
  id: string;
  advertiser: string;
  kind: string;
  design: string;
  format?: string;
  label: string | null;
  headline: string;
  body: string;
  cta: string;
  url: string;
  mediaUrl: string | null;
};

/** Display rules from backend-api (`display` in `GET /v1/ads`). */
export type AdDisplay = {
  rotateMinMs: number;
  rotateMaxMs: number;
  perPageMin: number;
  perPageMax: number;
};

/** Used until / unless the API answers: swap every 30s–10min, 1–7 ads a page. */
const DEFAULT_DISPLAY: AdDisplay = {
  rotateMinMs: 30_000,
  rotateMaxMs: 600_000,
  perPageMin: 1,
  perPageMax: 7,
};

const FEED_SIZE = 150;
const CACHE_MS = 20 * 60_000;
const LOAD_TIMEOUT_MS = 2500;
const RETRY_MS = 60_000;
const KINDS: BrandCreative["kind"][] = [
  "tool",
  "portfolio",
  "package",
  "hire",
  "partner",
];

const LAYOUTS = ["card", "poster", "banner", "text"] as const;

let remote: BrandCreative[] | null = null;
let loading: Promise<void> | null = null;
let failedAt = 0;
let display: AdDisplay = DEFAULT_DISPLAY;

function cacheKey() {
  return `wpseemol-ad-feed:v3:${AD_SELF_PROJECT}`;
}

function withUtm(url: string): string {
  try {
    const u = new URL(url);
    u.searchParams.set("utm_source", "wpseemol");
    u.searchParams.set("utm_medium", "ad");
    u.searchParams.set("utm_campaign", AD_SELF_PROJECT);
    return u.toString();
  } catch {
    return url;
  }
}

function toCreative(row: AdRow): BrandCreative | null {
  if (row.advertiser === AD_SELF_PROJECT) return null;
  const project = adProjects().find((p) => p.id === row.advertiser);
  const name = project?.name ?? row.advertiser;

  let href = row.url;
  if (href.startsWith("/")) {
    if (!project) return null;
    href = `${projectBaseUrl(project)}${href}`;
  }
  if (!project || project.utm) href = withUtm(href);

  const pattern = (AD_PATTERNS as readonly string[]).includes(row.design)
    ? (row.design as AdPattern)
    : "classic";
  const kind = (KINDS as string[]).includes(row.kind)
    ? (row.kind as BrandCreative["kind"])
    : (project?.kind ?? "tool");
  const layout = (LAYOUTS as readonly string[]).includes(row.format ?? "")
    ? (row.format as NonNullable<BrandCreative["layout"]>)
    : "card";
  if ((layout === "poster" || layout === "banner") && !row.mediaUrl)
    return null;
  const media =
    row.mediaUrl && layout !== "text"
      ? {
          type: row.mediaUrl.endsWith(".svg")
            ? ("gif" as const)
            : ("image" as const),
          src: row.mediaUrl,
          alt: `${name} ad`,
        }
      : undefined;
  const label =
    row.label ||
    (media
      ? `Sponsored · ${name}`
      : pattern === "portrait"
        ? "Ad · photo"
        : pattern === "price"
          ? "Ad · package"
          : `Ad · ${name}`);

  return {
    id: row.id,
    kind,
    label,
    headline: row.headline,
    body: row.body,
    cta: row.cta,
    href,
    pattern,
    projectId: row.advertiser as AdProjectId,
    media,
    portraitSrc: null,
    layout,
  };
}

type FeedCache = { at: number; ads: AdRow[]; display?: Partial<AdDisplay> };

function readCache(): FeedCache | null {
  try {
    const raw = sessionStorage.getItem(cacheKey());
    if (!raw) return null;
    const parsed = JSON.parse(raw) as FeedCache;
    if (Date.now() - parsed.at > CACHE_MS || !Array.isArray(parsed.ads))
      return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeCache(ads: AdRow[], shown?: Partial<AdDisplay>) {
  try {
    sessionStorage.setItem(
      cacheKey(),
      JSON.stringify({ at: Date.now(), ads, display: shown }),
    );
  } catch {
    /* storage blocked — memory only */
  }
}

function applyDisplay(next: Partial<AdDisplay> | undefined) {
  if (!next) return;
  const num = (v: unknown, fallback: number) =>
    typeof v === "number" && Number.isFinite(v) ? v : fallback;
  const rotateMinMs = Math.max(
    10_000,
    num(next.rotateMinMs, DEFAULT_DISPLAY.rotateMinMs),
  );
  const perPageMin = Math.max(
    0,
    num(next.perPageMin, DEFAULT_DISPLAY.perPageMin),
  );
  display = {
    rotateMinMs,
    rotateMaxMs: Math.max(
      rotateMinMs,
      num(next.rotateMaxMs, DEFAULT_DISPLAY.rotateMaxMs),
    ),
    perPageMin,
    perPageMax: Math.max(
      perPageMin,
      1,
      num(next.perPageMax, DEFAULT_DISPLAY.perPageMax),
    ),
  };
}

/** Current display rules (backend values once the feed has loaded). */
export function adDisplay(): AdDisplay {
  return display;
}

/** Random time until an ad unit swaps to its next ad. */
export function nextAdRotationMs(): number {
  const { rotateMinMs, rotateMaxMs } = display;
  return (
    rotateMinMs + Math.floor(Math.random() * (rotateMaxMs - rotateMinMs + 1))
  );
}

function applyRows(rows: AdRow[]) {
  const pool = rows
    .map(toCreative)
    .filter((c): c is BrandCreative => c !== null);
  if (pool.length) remote = pool;
}

/** Ads loaded from backend-api, or null while loading / when the API is unavailable. */
export function remoteAdPool(): BrandCreative[] | null {
  return remote;
}

/**
 * Loads the ad inventory once per tab (cached 20 min). Resolves within
 * ~2.5s either way; on failure the kit falls back to its built-in creatives.
 */
export function ensureAdFeed(): Promise<void> {
  if (remote) return Promise.resolve();
  if (typeof window === "undefined") return Promise.resolve();
  if (failedAt && Date.now() - failedAt < RETRY_MS) return Promise.resolve();

  const cached = readCache();
  if (cached) {
    applyDisplay(cached.display);
    applyRows(cached.ads);
    if (remote) return Promise.resolve();
  }

  loading ||= fetchAdRows(
    `/v1/ads?exclude=${encodeURIComponent(AD_SELF_PROJECT)}&limit=${FEED_SIZE}`,
  )
    .then((data) => {
      const rows = Array.isArray(data?.ads) ? (data.ads as AdRow[]) : [];
      const shown = (data as { display?: Partial<AdDisplay> } | null)?.display;
      writeCache(rows, shown);
      applyDisplay(shown);
      applyRows(rows);
      if (!remote) failedAt = Date.now();
    })
    .catch(() => {
      failedAt = Date.now();
    })
    .finally(() => {
      loading = null;
    });

  return Promise.race([
    loading,
    new Promise<void>((resolve) => window.setTimeout(resolve, LOAD_TIMEOUT_MS)),
  ]);
}
