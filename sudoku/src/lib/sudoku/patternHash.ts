import { createHash } from "node:crypto";
import type { Grid } from "./types";
import { gridToString } from "./types";

/**
 * Canonical pattern signature from the starting clue layout.
 * Digits are remapped to ranks by first appearance so isomorphic
 * fillings of the same mask still share a hash family; we also
 * include the exact clue mask + relative digit permutation fingerprint.
 */
export function patternHash(initial: Grid): string {
  const mask = initial.map((v) => (v === 0 ? "0" : "1")).join("");
  const map = new Map<number, number>();
  let next = 1;
  const normalized = initial.map((v) => {
    if (v === 0) return "0";
    if (!map.has(v)) map.set(v, next++);
    return String(map.get(v));
  }).join("");

  const raw = `${mask}:${normalized}:${gridToString(initial)}`;
  return createHash("sha256").update(raw).digest("hex").slice(0, 32);
}
