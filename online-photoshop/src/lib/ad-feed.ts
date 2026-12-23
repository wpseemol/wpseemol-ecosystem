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
  label: string | null;
  headline: string;
  body: string;
  cta: string;
  url: string;
  mediaUrl: string | null;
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

let remote: BrandCreative[] | null = null;
let loading: Promise<void> | null = null;
let failedAt = 0;

function cacheKey() {
  return `wpseemol-ad-feed:v1:${AD_SELF_PROJECT}`;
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
  const media = row.mediaUrl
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
  };
}

function readCache(): AdRow[] | null {
  try {
    const raw = sessionStorage.getItem(cacheKey());
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { at: number; ads: AdRow[] };
    if (Date.now() - parsed.at > CACHE_MS || !Array.isArray(parsed.ads))
      return null;
    return parsed.ads;
  } catch {
    return null;
  }
}

function writeCache(ads: AdRow[]) {
  try {
    sessionStorage.setItem(cacheKey(), JSON.stringify({ at: Date.now(), ads }));
  } catch {
    /* storage blocked — memory only */
  }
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
    applyRows(cached);
    if (remote) return Promise.resolve();
  }

  loading ||= fetchAdRows(
    `/v1/ads?exclude=${encodeURIComponent(AD_SELF_PROJECT)}&limit=${FEED_SIZE}`,
  )
    .then((data) => {
      const rows = Array.isArray(data?.ads) ? (data.ads as AdRow[]) : [];
      writeCache(rows);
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
