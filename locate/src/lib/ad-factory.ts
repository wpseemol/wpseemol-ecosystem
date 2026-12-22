import {
  AD_PATTERNS,
  AD_TONES,
  adProjects,
  projectBaseUrl,
  type AdPattern,
  type AdProject,
  type AdTone,
} from "@/lib/ad-catalog";

export type BrandCreative = {
  id: string;
  kind: "tool" | "portfolio" | "package" | "hire";
  label: string;
  headline: string;
  body: string;
  cta: string;
  href: string;
  pattern: AdPattern;
  projectId: string;
  media?: {
    type: "gif" | "image";
    src: string;
    alt?: string;
  };
  /** When set, show the signed-in user's photo in the creative. */
  portraitSrc?: string | null;
};

export type AdPickOptions = {
  avoidId?: string;
  /** Prefer GIF/media creatives */
  preferMedia?: boolean;
  /** Signed-in user photo for portrait patterns */
  userPhoto?: string | null;
  userName?: string | null;
};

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

/**
 * Theoretical inventory size (projects × paths × hooks × bodies × ctas × patterns × tones).
 * Used for labels / debugging — we sample, we don't allocate 100k objects.
 */
export function adInventorySize(): number {
  let n = 0;
  for (const p of adProjects()) {
    n +=
      p.paths.length *
      p.hooks.length *
      p.bodies.length *
      p.ctas.length *
      AD_PATTERNS.length *
      AD_TONES.length;
  }
  return n;
}

function toneHeadline(tone: AdTone, hook: string, name: string): string {
  switch (tone) {
    case "friendly":
      return hook.includes(name) ? hook : `${hook} — ${name}`;
    case "pro":
      return hook;
    case "playful":
      return `${hook} ✨`;
    case "premium":
      return hook.replace(/\s+/g, " ").trim();
    default:
      return hook;
  }
}

function patternLabel(pattern: AdPattern, project: AdProject): string {
  if (pattern === "gif") return "Ad · GIF";
  if (pattern === "portrait") return "Ad · photo";
  if (pattern === "price") return "Ad · package";
  return `Ad · ${project.name}`;
}

function patternKind(
  pattern: AdPattern,
  project: AdProject,
): BrandCreative["kind"] {
  if (pattern === "portrait" || pattern === "invite") return "hire";
  if (pattern === "price" || project.id === "api") return "package";
  return project.kind;
}

function buildHref(project: AdProject, path: string): string {
  const base = projectBaseUrl(project);
  if (project.id === "api" && path.startsWith("/v1")) {
    // Point humans at contact package instead of raw health JSON
    const site = envSite();
    return `${site}/contact?package=api-starter`;
  }
  if (path === "/") return base;
  return `${base}${path}`;
}

function envSite() {
  return (
    process.env.NEXT_PUBLIC_WPSEEMOL_URL?.replace(/\/+$/, "") ||
    "https://www.wpseemol.site"
  );
}

function mediaFor(
  pattern: AdPattern,
  project: AdProject,
  rng: () => number,
): BrandCreative["media"] | undefined {
  if (pattern !== "gif" && pattern !== "split" && pattern !== "night") {
    // Occasionally attach media to other patterns
    if (rng() > 0.18 || !project.media?.length) return undefined;
  }
  if (!project.media?.length && pattern === "gif") {
    // Fall back to shared animated set
    const shared = [
      "/ads/arena-board.svg",
      "/ads/sudoku-pulse.svg",
      "/ads/locate-pin.svg",
      "/ads/hire-pulse.svg",
    ];
    return {
      type: "gif",
      src: pick(rng, shared),
      alt: `${project.name} animated ad`,
    };
  }
  if (!project.media?.length) return undefined;
  return {
    type: "gif",
    src: pick(rng, project.media),
    alt: `${project.name} animated ad`,
  };
}

/** Materialize one creative from combinatorial space. */
export function materializeCreative(
  seed: number,
  opts: AdPickOptions = {},
): BrandCreative {
  const rng = mulberry32(seed);
  const projects = adProjects();
  const project = pick(rng, projects);
  const path = pick(rng, project.paths);
  const hook = pick(rng, project.hooks);
  const body = pick(rng, project.bodies);
  const cta = pick(rng, project.ctas);
  let pattern = pick(rng, AD_PATTERNS);
  const tone = pick(rng, AD_TONES);

  if (opts.preferMedia && rng() < 0.55) pattern = "gif";
  if (opts.userPhoto && rng() < 0.22) pattern = "portrait";

  const kind = patternKind(pattern, project);
  let headline = toneHeadline(tone, hook, project.name);
  let adBody = body;

  if (pattern === "question") {
    headline = headline.endsWith("?") ? headline : `${headline}?`;
  }
  if (pattern === "urgency") {
    adBody = `Limited slots · ${body}`;
  }
  if (pattern === "metric") {
    adBody = `Live in production · ${body}`;
  }
  if (pattern === "portrait" && opts.userName) {
    headline = `${opts.userName} builds with ${project.name}`;
    adBody = `Your photo on a ${project.name} creative — ${body}`;
  } else if (pattern === "portrait") {
    headline = `Built by Seemol · ${project.name}`;
  }
  if (pattern === "price" && project.id === "api") {
    headline = pick(rng, [
      "API Starter — from $899",
      "Product Launch — from $2400",
      "Ecosystem Suite — custom quote",
    ]);
  }

  const id = [
    "g",
    project.id,
    pattern,
    tone,
    path.path.replace(/\W+/g, "") || "root",
    (seed >>> 0).toString(36),
  ].join("-");

  const media = mediaFor(pattern, project, rng);

  return {
    id,
    kind,
    label: patternLabel(pattern, project),
    headline,
    body: adBody,
    cta,
    href: buildHref(project, path.path),
    pattern,
    projectId: project.id,
    media,
    portraitSrc:
      pattern === "portrait" || pattern === "invite"
        ? opts.userPhoto || null
        : null,
  };
}

/** Sample a random creative from the huge inventory. */
export function pickRandomCreative(opts: AdPickOptions = {}): BrandCreative {
  const seed =
    (Math.floor(Math.random() * 0xffffffff) ^
      hashStr(opts.avoidId || "") ^
      Date.now()) >>>
    0;
  let creative = materializeCreative(seed, opts);
  // Avoid immediate repeat when possible
  if (opts.avoidId && creative.id === opts.avoidId) {
    creative = materializeCreative((seed + 7919) >>> 0, opts);
  }
  return creative;
}

/** Prefer a different project than last. */
export function pickNextCreative(
  last: BrandCreative | null,
  opts: AdPickOptions = {},
): BrandCreative {
  for (let i = 0; i < 8; i++) {
    const next = pickRandomCreative({
      ...opts,
      avoidId: last?.id,
      preferMedia: opts.preferMedia ?? Math.random() < 0.4,
    });
    if (!last || next.projectId !== last.projectId || next.pattern !== last.pattern) {
      return next;
    }
  }
  return pickRandomCreative({ ...opts, avoidId: last?.id });
}

/** Static fallbacks for SSR / empty. */
export function fallbackCreative(): BrandCreative {
  return materializeCreative(42, {});
}
