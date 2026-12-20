/**
 * Ad inventory facade — huge generative pool across all running projects.
 */
export type { BrandCreative, AdPickOptions } from "@/lib/ad-factory";
export {
  adInventorySize,
  fallbackCreative,
  pickNextCreative,
  pickRandomCreative,
} from "@/lib/ad-factory";

import {
  fallbackCreative,
  pickRandomCreative,
  type AdPickOptions,
  type BrandCreative,
} from "@/lib/ad-factory";

/** Lightweight sample array for older call sites. */
export function brandCreatives(): BrandCreative[] {
  return Array.from({ length: 24 }, (_, i) =>
    pickRandomCreative({ preferMedia: i % 3 === 0 }),
  );
}

export function pickCreative(
  list: BrandCreative[],
  avoidId?: string,
): BrandCreative {
  if (!list.length) return fallbackCreative();
  const pool = avoidId ? list.filter((c) => c.id !== avoidId) : list;
  const src = pool.length ? pool : list;
  return src[Math.floor(Math.random() * src.length)]!;
}

export function pickCreativeMixed(
  _list: BrandCreative[],
  avoidId?: string,
  opts?: AdPickOptions,
): BrandCreative {
  return pickRandomCreative({
    avoidId,
    preferMedia: true,
    ...opts,
  });
}

export function randomRotateMs() {
  return 9000 + Math.floor(Math.random() * 19000);
}
