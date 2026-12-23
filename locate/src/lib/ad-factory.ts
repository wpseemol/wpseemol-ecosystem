import {
  AD_PATTERNS,
  AD_TONES,
  adProjects,
  projectBaseUrl,
  type AdPattern,
  type AdProject,
  type AdProjectId,
  type AdTone,
} from "@/lib/ad-catalog";
import { remoteAdPool } from "@/lib/ad-feed";

export type BrandCreative = {
  id: string;
  kind: AdProject["kind"];
  label: string;
  headline: string;
  body: string;
  cta: string;
  href: string;
  pattern: AdPattern;
  projectId: AdProjectId;
  media?: {
    type: "gif" | "image";
    src: string;
    alt?: string;
  };
  /** When set, show the signed-in user's photo in the creative. */
  portraitSrc?: string | null;
  /** Admin-chosen layout: card (default) | poster (image is the ad) | banner (wide image strip) | text (text link only). */
  layout?: "card" | "poster" | "banner" | "text";
};

export type AdPickOptions = {
  /** The app showing the ad — its own product is never advertised to itself. */
  self?: AdProjectId | null;
  /** Prefer image / animated creatives */
  preferMedia?: boolean;
  /** Signed-in user photo for portrait patterns */
  userPhoto?: string | null;
  userName?: string | null;
};

/** Unique creatives per app — split evenly across every other advertiser. */
const POOL_TARGET = 600;

/** Patterns whose copy only fits our own products (English, SaaS-style). */
const PARTNER_PATTERNS: readonly AdPattern[] = AD_PATTERNS.filter(
  (p) =>
    p !== "question" &&
    p !== "urgency" &&
    p !== "metric" &&
    p !== "price" &&
    p !== "portrait" &&
    p !== "invite",
);

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick<T>(rng: () => number, list: readonly T[]): T {
  return list[Math.floor(rng() * list.length) % list.length]!;
}

function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function toneHeadline(tone: AdTone, hook: string, name: string): string {
  switch (tone) {
    case "friendly":
      return hook.includes(name) ? hook : `${hook} — ${name}`;
    case "playful":
      return `${hook} ✨`;
    case "premium":
      return hook.replace(/\s+/g, " ").trim();
    default:
      return hook;
  }
}

function patternLabel(
  pattern: AdPattern,
  project: AdProject,
  hasMedia: boolean,
): string {
  if (hasMedia) return `Sponsored · ${project.name}`;
  if (pattern === "portrait") return "Ad · photo";
  if (pattern === "price") return "Ad · package";
  return `Ad · ${project.name}`;
}

function patternKind(
  pattern: AdPattern,
  project: AdProject,
): BrandCreative["kind"] {
  if (project.kind === "partner") return "partner";
  if (pattern === "portrait" || pattern === "invite") return "hire";
  if (pattern === "price" || project.id === "api") return "package";
  return project.kind;
}

function envSite() {
  return (
    process.env.NEXT_PUBLIC_WPSEEMOL_URL?.replace(/\/+$/, "") ||
    "https://www.wpseemol.site"
  );
}

function buildHref(
  project: AdProject,
  path: string,
  self: AdProjectId | null,
): string {
  if (project.id === "api") return `${envSite()}/contact?package=api-starter`;
  const base = projectBaseUrl(project);
  const url = path === "/" ? `${base}/` : `${base}${path}`;
  if (!project.utm) return url;
  const params = new URLSearchParams({
    utm_source: "wpseemol",
    utm_medium: "ad",
    utm_campaign: self || "ecosystem",
  });
  return `${url}?${params.toString()}`;
}

/** Materialize one creative for a specific advertiser. */
function materializeCreative(
  project: AdProject,
  seed: number,
  self: AdProjectId | null,
): BrandCreative {
  const rng = mulberry32(seed);
  const path = pick(rng, project.paths);
  const hook = pick(rng, project.hooks);
  const body = pick(rng, project.bodies);
  const cta = pick(rng, project.ctas);
  const isPartner = project.kind === "partner";
  let pattern = pick(rng, isPartner ? PARTNER_PATTERNS : AD_PATTERNS);
  const tone = pick(rng, AD_TONES);

  const ownMedia = project.media?.length ? pick(rng, project.media) : null;
  // Media only ever comes from the advertiser itself; without it, a "gif" slot is a text ad.
  const wantsMedia =
    pattern === "gif" ||
    pattern === "split" ||
    pattern === "night" ||
    rng() < 0.15;
  const media =
    ownMedia && wantsMedia
      ? {
          type: ownMedia.endsWith(".svg")
            ? ("gif" as const)
            : ("image" as const),
          src: ownMedia,
          alt: `${project.name} ad`,
        }
      : undefined;
  if (pattern === "gif" && !media) pattern = "classic";

  let headline = toneHeadline(tone, hook, project.name);
  let adBody = body;
  if (pattern === "question" && !headline.endsWith("?"))
    headline = `${headline}?`;
  if (pattern === "urgency") adBody = `Limited slots · ${body}`;
  if (pattern === "metric") adBody = `Live in production · ${body}`;
  if (pattern === "portrait") headline = `Built by Seemol · ${project.name}`;
  if (pattern === "price" && project.id === "api") {
    headline = pick(rng, [
      "API Starter — from $899",
      "Product Launch — from $2400",
      "Ecosystem Suite — custom quote",
    ]);
  }

  return {
    id: ["g", project.id, pattern, tone, (seed >>> 0).toString(36)].join("-"),
    kind: patternKind(pattern, project),
    label: patternLabel(pattern, project, Boolean(media)),
    headline,
    body: adBody,
    cta,
    href: buildHref(project, path.path, self),
    pattern,
    projectId: project.id,
    media,
    portraitSrc: null,
  };
}

const pools = new Map<string, BrandCreative[]>();

/**
 * Creative pool for one app (excludes `self`): the admin-managed ads from
 * backend-api when loaded (lib/ad-feed.ts), else the built-in generated set.
 */
function poolFor(self: AdProjectId | null): BrandCreative[] {
  const fromApi = remoteAdPool();
  if (fromApi?.length) return fromApi;

  const key = self || "none";
  const cached = pools.get(key);
  if (cached) return cached;

  const projects = adProjects().filter((p) => p.id !== self);
  const perProject = Math.ceil(POOL_TARGET / projects.length);
  const pool: BrandCreative[] = [];

  for (const project of projects) {
    const seen = new Set<string>();
    const base = hashStr(project.id);
    for (let i = 0; seen.size < perProject && i < perProject * 40; i++) {
      const c = materializeCreative(
        project,
        (base ^ Math.imul(i + 1, 2654435761)) >>> 0,
        self,
      );
      const text = [
        c.headline,
        c.body,
        c.cta,
        c.pattern,
        c.media?.src ?? "",
      ].join("|");
      if (seen.has(text)) continue;
      seen.add(text);
      pool.push(c);
    }
  }

  pools.set(key, pool);
  return pool;
}

/** Number of distinct creatives this app rotates through. */
export function adInventorySize(self: AdProjectId | null = null): number {
  return poolFor(self).length;
}

type Deck = { size: number; order: number[]; pos: number };

function shuffled(n: number): number[] {
  const a = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

const decks = new Map<string, Deck>();

/**
 * Shuffled deck per app, persisted per browser: every slot and every visit
 * deals the next unseen creative until the whole pool has been shown.
 */
function deckFor(self: AdProjectId | null, size: number): Deck {
  const key = `wpseemol-ad-deck:${self || "none"}`;
  const mem = decks.get(key);
  if (mem && mem.size === size) return mem;

  let deck: Deck | null = null;
  try {
    const raw =
      typeof localStorage !== "undefined" ? localStorage.getItem(key) : null;
    const parsed = raw ? (JSON.parse(raw) as Deck) : null;
    if (parsed && parsed.size === size && parsed.order?.length === size)
      deck = parsed;
  } catch {
    /* storage blocked — in-memory deck only */
  }
  deck ||= { size, order: shuffled(size), pos: 0 };
  decks.set(key, deck);
  return deck;
}

function saveDeck(self: AdProjectId | null, deck: Deck) {
  try {
    localStorage.setItem(
      `wpseemol-ad-deck:${self || "none"}`,
      JSON.stringify(deck),
    );
  } catch {
    /* ignore */
  }
}

function personalize(c: BrandCreative, opts: AdPickOptions): BrandCreative {
  if (!opts.userPhoto || (c.pattern !== "portrait" && c.pattern !== "invite"))
    return c;
  const name =
    adProjects().find((p) => p.id === c.projectId)?.name ?? "wpseemol";
  return {
    ...c,
    portraitSrc: opts.userPhoto,
    ...(c.pattern === "portrait" && opts.userName
      ? { headline: `${opts.userName}, try ${name}` }
      : {}),
  };
}

/** Advertisers / headlines dealt most recently on this page (all slots). */
const recentlyDealt: { projectId: string; headline: string }[] = [];
const RECENT_DEALT = 7;

/**
 * Next creative from the deck — avoids the slot's last advertiser and anything
 * other slots on the page just showed, so neighbours never look duplicated.
 */
export function pickNextCreative(
  last: BrandCreative | null,
  opts: AdPickOptions = {},
): BrandCreative {
  const self = opts.self ?? null;
  const pool = poolFor(self);
  const deck = deckFor(self, pool.length);

  if (deck.pos >= deck.order.length) {
    deck.order = shuffled(pool.length);
    deck.pos = 0;
  }

  const lookahead = Math.min(16, deck.order.length - deck.pos);
  let chosen = 0;
  for (let k = 0; k < lookahead; k++) {
    const c = pool[deck.order[deck.pos + k]!]!;
    const freshAdvertiser =
      (!last || c.projectId !== last.projectId) &&
      !recentlyDealt.some(
        (r) => r.projectId === c.projectId || r.headline === c.headline,
      );
    const mediaOk = !opts.preferMedia || Boolean(c.media);
    if (freshAdvertiser && mediaOk) {
      chosen = k;
      break;
    }
    if (freshAdvertiser && chosen === 0 && k > 0) chosen = k;
  }

  const i = deck.pos + chosen;
  [deck.order[deck.pos], deck.order[i]] = [
    deck.order[i]!,
    deck.order[deck.pos]!,
  ];
  const creative = pool[deck.order[deck.pos]!]!;
  deck.pos += 1;
  saveDeck(self, deck);
  recentlyDealt.push({
    projectId: creative.projectId,
    headline: creative.headline,
  });
  if (recentlyDealt.length > RECENT_DEALT) recentlyDealt.shift();

  return personalize(creative, opts);
}
