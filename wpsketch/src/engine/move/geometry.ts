import type { Layer } from "@/types/editor";

export type Pt = { x: number; y: number };
export type Rect = { x: number; y: number; w: number; h: number };

const RAD = Math.PI / 180;

/** Rotates `p` around `c` by `deg` (clockwise on screen, same as canvas `rotate`). */
export function rotatePt(p: Pt, c: Pt, deg: number): Pt {
  if (!deg) return p;
  const a = deg * RAD;
  const cos = Math.cos(a);
  const sin = Math.sin(a);
  const dx = p.x - c.x;
  const dy = p.y - c.y;
  return { x: c.x + dx * cos - dy * sin, y: c.y + dx * sin + dy * cos };
}

/** Pivot the renderer rotates a layer around: the middle of its full frame. */
export function layerCenter(l: Pick<Layer, "x" | "y" | "width" | "height">): Pt {
  return { x: l.x + l.width / 2, y: l.y + l.height / 2 };
}

export function layerFrame(l: Pick<Layer, "x" | "y" | "width" | "height">): Rect {
  return { x: l.x, y: l.y, w: l.width, h: l.height };
}

export function rectCorners(r: Rect): Pt[] {
  return [
    { x: r.x, y: r.y },
    { x: r.x + r.w, y: r.y },
    { x: r.x + r.w, y: r.y + r.h },
    { x: r.x, y: r.y + r.h },
  ];
}

/** Axis-aligned bounds of a rect rotated around `c`. */
export function rotatedBounds(r: Rect, c: Pt, deg: number): Rect {
  const pts = rectCorners(r).map((p) => rotatePt(p, c, deg));
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}

export function unionRects(rects: Rect[]): Rect | null {
  if (rects.length === 0) return null;
  const x0 = Math.min(...rects.map((r) => r.x));
  const y0 = Math.min(...rects.map((r) => r.y));
  const x1 = Math.max(...rects.map((r) => r.x + r.w));
  const y1 = Math.max(...rects.map((r) => r.y + r.h));
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

export function pointInRect(p: Pt, r: Rect): boolean {
  return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
}

export function pointInPolygon(p: Pt, poly: Pt[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i];
    const b = poly[j];
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

export function normalizeDeg(deg: number): number {
  let d = ((deg % 360) + 360) % 360;
  if (d > 180) d -= 360;
  return Math.round(d * 100) / 100;
}
