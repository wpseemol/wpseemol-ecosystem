/**
 * Starter ad inventory for the shared ad kit (every environment).
 *
 * Generates PER_ADVERTISER unique ads per advertiser from ad-catalog.json
 * (hooks × bodies × CTAs × designs × tones). Runs only while the Ad table is
 * empty, so ads an admin deletes or edits are never re-created on deploy.
 * Force a refill on an empty table with `pnpm db:seed`.
 */
import { readFileSync } from 'node:fs';

const PER_ADVERTISER = 60;

/** Designs whose copy only fits our own products (English, SaaS-style). */
const OWN_ONLY = new Set(['question', 'urgency', 'metric', 'price', 'portrait', 'invite']);
/** Designs that show the advertiser's media when it has some. */
const MEDIA_DESIGNS = new Set(['gif', 'split', 'night']);

const WPSEEMOL_URL = 'https://www.wpseemol.site';

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

const pick = (rng, list) => list[Math.floor(rng() * list.length) % list.length];

function toneHeadline(tone, hook, name) {
  if (tone === 'friendly') return hook.includes(name) ? hook : `${hook} — ${name}`;
  if (tone === 'playful') return `${hook} ✨`;
  return hook.replace(/\s+/g, ' ').trim();
}

function adKind(design, project) {
  if (project.kind === 'partner') return 'partner';
  if (design === 'portrait' || design === 'invite') return 'hire';
  if (design === 'price' || project.id === 'api') return 'package';
  return project.kind;
}

function adUrl(project, path) {
  if (project.id === 'api') return `${WPSEEMOL_URL}/contact?package=api-starter`;
  if (project.kind === 'partner') return `${project.fallbackHost.replace(/\/+$/, '')}${path === '/' ? '/' : path}`;
  return path;
}

function buildAd(project, designs, tones, seed) {
  const rng = mulberry32(seed);
  const path = pick(rng, project.paths).path;
  const hook = pick(rng, project.hooks);
  const body = pick(rng, project.bodies);
  const cta = pick(rng, project.ctas);
  let design = pick(rng, designs);
  const tone = pick(rng, tones);

  const ownMedia = project.media?.length ? pick(rng, project.media) : null;
  const wantsMedia = MEDIA_DESIGNS.has(design) || rng() < 0.15;
  const mediaUrl = ownMedia && wantsMedia ? ownMedia : null;
  if (design === 'gif' && !mediaUrl) design = 'classic';

  let headline = toneHeadline(tone, hook, project.name);
  let adBody = body;
  if (design === 'question' && !headline.endsWith('?')) headline = `${headline}?`;
  if (design === 'urgency') adBody = `Limited slots · ${body}`;
  if (design === 'metric') adBody = `Live in production · ${body}`;
  if (design === 'portrait') headline = `Built by Seemol · ${project.name}`;
  if (design === 'price' && project.id === 'api') {
    headline = pick(rng, ['API Starter — from $899', 'Product Launch — from $2400', 'Ecosystem Suite — custom quote']);
  }

  return {
    advertiser: project.id,
    kind: adKind(design, project),
    design,
    headline: headline.slice(0, 120),
    body: adBody.slice(0, 240),
    cta: cta.slice(0, 40),
    url: adUrl(project, path),
    mediaUrl,
  };
}

export function generateAds() {
  const catalog = JSON.parse(readFileSync(new URL('./ad-catalog.json', import.meta.url), 'utf8'));
  const ads = [];
  for (const project of catalog.projects) {
    const designs =
      project.kind === 'partner' ? catalog.patterns.filter((p) => !OWN_ONLY.has(p)) : catalog.patterns;
    const seen = new Set();
    const base = hashStr(project.id);
    for (let i = 0; seen.size < PER_ADVERTISER && i < PER_ADVERTISER * 60; i++) {
      const ad = buildAd(project, designs, catalog.tones, (base ^ Math.imul(i + 1, 2654435761)) >>> 0);
      const key = [ad.headline, ad.body, ad.cta, ad.design, ad.mediaUrl ?? ''].join('|');
      if (seen.has(key)) continue;
      seen.add(key);
      ads.push({ id: `seed_ad_${project.id}_${String(seen.size).padStart(3, '0')}`, ...ad });
    }
  }
  return ads;
}

export async function seedAds(db, log) {
  const existing = await db.ad.count();
  if (existing > 0) {
    log(`Ads: ${existing} in inventory — starter set skipped.`);
    return;
  }
  const ads = generateAds();
  const { count } = await db.ad.createMany({ data: ads, skipDuplicates: true });
  log(`Ads: seeded ${count} starter ads.`);
}
