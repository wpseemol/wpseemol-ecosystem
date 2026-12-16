export type BrandCreative = {
  id: string;
  kind: "tool" | "portfolio" | "package" | "hire";
  label: string;
  headline: string;
  body: string;
  cta: string;
  href: string;
};

function stripSlash(url: string) {
  return url.replace(/\/+$/, "");
}

function envUrl(key: string, fallback: string) {
  const v = process.env[key]?.trim();
  return stripSlash(v || fallback);
}

/** Full house of real wpseemol destinations — rotated like live inventory. */
export function brandCreatives(): BrandCreative[] {
  const site = envUrl("NEXT_PUBLIC_WPSEEMOL_URL", "https://www.wpseemol.site");
  const locate = envUrl("NEXT_PUBLIC_LOCATE_URL", "https://locate.wpseemol.site");
  const social = envUrl("NEXT_PUBLIC_SOCIAL_URL", "https://social.wpseemol.site");
  const photoshop = envUrl(
    "NEXT_PUBLIC_PHOTOSHOP_URL",
    "https://photoshop.wpseemol.site",
  );
  const sudoku = envUrl("NEXT_PUBLIC_SUDOKU_URL", "https://sudoku.wpseemol.site");

  return [
    {
      id: "portfolio-home",
      kind: "portfolio",
      label: "Ad · portfolio",
      headline: "Seemol Chakroborti — wpSeemol",
      body: "Full-stack portfolio from Khulna — Next.js, APIs, and shipped tools.",
      cta: "Visit site",
      href: site,
    },
    {
      id: "portfolio-tools",
      kind: "portfolio",
      label: "Sponsored · tools",
      headline: "Games & tools by Seemol",
      body: "Locate, arena, Sudoku, Social, Photoshop — one suite.",
      cta: "Browse tools",
      href: `${site}/tools`,
    },
    {
      id: "portfolio-projects",
      kind: "portfolio",
      label: "Ad · projects",
      headline: "Working projects on the portfolio",
      body: "Case-style cards for real client and product work.",
      cta: "See projects",
      href: `${site}/projects`,
    },
    {
      id: "portfolio-about",
      kind: "portfolio",
      label: "Sponsored · about",
      headline: "5+ years building for the web",
      body: "Next.js, React, Node, Laravel — hire for product work.",
      cta: "About Seemol",
      href: `${site}/about`,
    },
    {
      id: "hire-contact",
      kind: "hire",
      label: "Sponsored · hire",
      headline: "Full-stack developer for hire",
      body: "Need an API, MVP, or multi-app suite? Start a conversation.",
      cta: "Contact",
      href: `${site}/contact`,
    },
    {
      id: "pkg-api",
      kind: "package",
      label: "Ad · package",
      headline: "API Starter — from $899",
      body: "Secure Express + Prisma with Google auth and key gates.",
      cta: "View package",
      href: `${site}/contact?package=api-starter`,
    },
    {
      id: "pkg-launch",
      kind: "package",
      label: "Ad · package",
      headline: "Product Launch — from $2400",
      body: "Branded Next.js frontend + API, deploy-ready CORS and env.",
      cta: "Launch MVP",
      href: `${site}/contact?package=product-launch`,
    },
    {
      id: "pkg-suite",
      kind: "package",
      label: "Ad · custom",
      headline: "Ecosystem Suite — custom quote",
      body: "Multi-app suite like wpseemol: tools, social, admin, one API.",
      cta: "Plan a suite",
      href: `${site}/contact?package=ecosystem-suite`,
    },
    {
      id: "tool-locate",
      kind: "tool",
      label: "Ad · Locate",
      headline: "Locate — share a live map pin",
      body: "Drop a pin, copy address fields, hand off delivery coords.",
      cta: "Open Locate",
      href: locate,
    },
    {
      id: "tool-sudoku",
      kind: "tool",
      label: "Ad · Sudoku",
      headline: "Sudoku — monthly winners",
      body: "First-solver patterns, 3-mistake destroy, Easy→Hard climb.",
      cta: "Play Sudoku",
      href: sudoku,
    },
    {
      id: "tool-photoshop",
      kind: "tool",
      label: "Ad · studio",
      headline: "Online Photoshop in the browser",
      body: "Layers, brushes, export — wpseemol Signal Blue studio.",
      cta: "Open studio",
      href: photoshop,
    },
    {
      id: "tool-social",
      kind: "tool",
      label: "Ad · Social",
      headline: "Social — posts, likes, comments",
      body: "Lean feed on the same Google login as the arena.",
      cta: "Open Social",
      href: social,
    },
  ];
}

export function pickCreative(
  list: BrandCreative[],
  avoidId?: string,
): BrandCreative {
  if (list.length === 0) {
    return {
      id: "fallback",
      kind: "portfolio",
      label: "Ad",
      headline: "wpSeemol",
      body: "Portfolio and tools.",
      cta: "Visit",
      href: "https://www.wpseemol.site",
    };
  }
  const pool = avoidId ? list.filter((c) => c.id !== avoidId) : list;
  const src = pool.length ? pool : list;
  return src[Math.floor(Math.random() * src.length)]!;
}

export function randomRotateMs() {
  // Uneven intervals so neighboring slots don't flip in sync.
  return 9000 + Math.floor(Math.random() * 19000);
}
