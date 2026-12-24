import type { Layer } from "@/types/editor";
import { layerBox } from "./contentBounds";
import {
  layerCenter,
  normalizeDeg,
  pointInRect,
  rectCorners,
  rotatePt,
  type Pt,
  type Rect,
} from "./geometry";

export type Handle = "nw" | "n" | "ne" | "e" | "se" | "s" | "sw" | "w" | "rotate";

const MIN_SIZE = 1;
const MAX_SIDE = 8192;
const ROTATE_STEM = 24;
const ROTATE_ZONE = 22;

/** Direction each resize handle points, in degrees (0 = east, clockwise). */
const HANDLE_DIR: Record<Exclude<Handle, "rotate">, number> = {
  e: 0, se: 45, s: 90, sw: 135, w: 180, nw: 225, n: 270, ne: 315,
};

const EDGE_ORDER: Exclude<Handle, "rotate">[] = ["nw", "ne", "se", "sw", "n", "e", "s", "w"];

/** The 8 resize points + rotate knob of a layer's box, rotated with the layer (document space). */
export function handlePoints(layer: Layer, zoom: number): { box: Rect; points: Record<Handle, Pt>; stem: Pt } | null {
  const box = layerBox(layer);
  if (!box) return null;
  const c = layerCenter(layer);
  const mx = box.x + box.w / 2;
  const my = box.y + box.h / 2;
  const local: Record<Handle, Pt> = {
    nw: { x: box.x, y: box.y },
    n: { x: mx, y: box.y },
    ne: { x: box.x + box.w, y: box.y },
    e: { x: box.x + box.w, y: my },
    se: { x: box.x + box.w, y: box.y + box.h },
    s: { x: mx, y: box.y + box.h },
    sw: { x: box.x, y: box.y + box.h },
    w: { x: box.x, y: my },
    rotate: { x: mx, y: box.y - ROTATE_STEM / zoom },
  };
  const points = {} as Record<Handle, Pt>;
  (Object.keys(local) as Handle[]).forEach((h) => (points[h] = rotatePt(local[h], c, layer.rotation)));
  return { box, points, stem: points.n };
}

/** Which handle (if any) is under the pointer. Touch gets bigger targets; outside a corner rotates. */
export function hitHandle(layer: Layer, pt: Pt, zoom: number, touch = false): Handle | null {
  const hp = handlePoints(layer, zoom);
  if (!hp) return null;
  const r = (touch ? 16 : 7) / zoom;
  const near = (h: Handle) => Math.hypot(pt.x - hp.points[h].x, pt.y - hp.points[h].y) <= r;

  if (near("rotate")) return "rotate";
  for (const h of EDGE_ORDER) {
    // Tiny boxes: edge handles would sit under the corners, so only offer them when there is room.
    if ((h === "n" || h === "s") && hp.box.w * zoom < 24) continue;
    if ((h === "e" || h === "w") && hp.box.h * zoom < 24) continue;
    if (near(h)) return h;
  }

  const local = rotatePt(pt, layerCenter(layer), -layer.rotation);
  if (!pointInRect(local, hp.box)) {
    const zone = ROTATE_ZONE / zoom;
    for (const corner of rectCorners(hp.box)) {
      if (Math.hypot(local.x - corner.x, local.y - corner.y) <= zone) return "rotate";
    }
  }
  return null;
}

/** CSS cursor for a handle, turned with the layer's rotation. */
export function handleCursor(handle: Handle, rotation: number): string {
  if (handle === "rotate") return ROTATE_CURSOR;
  const angle = (((HANDLE_DIR[handle] + rotation) % 180) + 180) % 180;
  return ["ew-resize", "nwse-resize", "ns-resize", "nesw-resize"][Math.round(angle / 45) % 4];
}

const ROTATE_CURSOR = `url("data:image/svg+xml;utf8,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M18.5 12a6.5 6.5 0 1 1-2-4.7M17 3.5v4h-4" stroke="#fff" stroke-width="4"/><path d="M18.5 12a6.5 6.5 0 1 1-2-4.7M17 3.5v4h-4" stroke="#000" stroke-width="1.8"/></svg>',
)}") 12 12, alias`;

export type ResizeOpts = {
  /** Shift: keep the box proportions */
  keepRatio: boolean;
  /** Alt: scale around the middle */
  fromCenter: boolean;
};

/**
 * New frame (x, y, width, height) for a layer whose box is dragged by `handle`.
 * `ptLocal` is the pointer in the layer's unrotated frame (rotate it by -rotation around the layer center first).
 */
export function resizeLayer(
  origin: Layer,
  box: Rect,
  handle: Exclude<Handle, "rotate">,
  ptLocal: Pt,
  opts: ResizeOpts,
): Pick<Layer, "x" | "y" | "width" | "height"> {
  const hasW = handle.includes("w");
  const hasE = handle.includes("e");
  const hasN = handle.includes("n");
  const hasS = handle.includes("s");
  const horiz = hasW || hasE;
  const vert = hasN || hasS;

  let l = box.x;
  let r = box.x + box.w;
  let t = box.y;
  let b = box.y + box.h;
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h / 2;

  if (opts.fromCenter) {
    if (horiz) {
      const hw = Math.max(MIN_SIZE / 2, hasE ? ptLocal.x - cx : cx - ptLocal.x);
      l = cx - hw;
      r = cx + hw;
    }
    if (vert) {
      const hh = Math.max(MIN_SIZE / 2, hasS ? ptLocal.y - cy : cy - ptLocal.y);
      t = cy - hh;
      b = cy + hh;
    }
  } else {
    if (hasW) l = Math.min(ptLocal.x, r - MIN_SIZE);
    if (hasE) r = Math.max(ptLocal.x, l + MIN_SIZE);
    if (hasN) t = Math.min(ptLocal.y, b - MIN_SIZE);
    if (hasS) b = Math.max(ptLocal.y, t + MIN_SIZE);
  }

  let sx = (r - l) / box.w;
  let sy = (b - t) / box.h;

  if (opts.keepRatio) {
    const s = horiz && !vert ? sx : vert && !horiz ? sy : Math.max(sx, sy);
    sx = s;
    sy = s;
  }

  // Never grow past the largest canvas we are willing to resample.
  const cap = Math.min(MAX_SIDE / origin.width, MAX_SIDE / origin.height);
  if (opts.keepRatio) {
    sx = sy = Math.min(sx, cap);
  } else {
    sx = Math.min(sx, MAX_SIDE / origin.width);
    sy = Math.min(sy, MAX_SIDE / origin.height);
  }
  sx = Math.max(sx, MIN_SIZE / box.w);
  sy = Math.max(sy, MIN_SIZE / box.h);

  // Layer sizes are whole pixels, so work from the rounded scale.
  const width = Math.max(MIN_SIZE, Math.round(origin.width * sx));
  const height = Math.max(MIN_SIZE, Math.round(origin.height * sy));
  const fx = width / origin.width;
  const fy = height / origin.height;

  // Anchor the side(s) that do not move: opposite edge, or the middle with Alt.
  const nw = box.w * fx;
  const nh = box.h * fy;
  let nl: number;
  let nt: number;
  if (opts.fromCenter || !horiz) nl = cx - nw / 2;
  else nl = hasW ? box.x + box.w - nw : box.x;
  if (opts.fromCenter || !vert) nt = cy - nh / 2;
  else nt = hasN ? box.y + box.h - nh : box.y;

  // Map the layer frame through the same scale: box.x -> nl, box.x + box.w -> nl + nw.
  let x = nl + (origin.x - box.x) * fx;
  let y = nt + (origin.y - box.y) * fy;

  // With rotation, keep the point that should stay put exactly where it was on screen.
  if (origin.rotation) {
    const fixed: Pt = {
      x: opts.fromCenter || !horiz ? cx : hasW ? box.x + box.w : box.x,
      y: opts.fromCenter || !vert ? cy : hasN ? box.y + box.h : box.y,
    };
    const c0 = layerCenter(origin);
    const target = rotatePt(fixed, c0, origin.rotation);
    const fixedNew: Pt = { x: nl + (fixed.x - box.x) * fx, y: nt + (fixed.y - box.y) * fy };
    const c1 = { x: x + width / 2, y: y + height / 2 };
    const now = rotatePt(fixedNew, c1, origin.rotation);
    x += target.x - now.x;
    y += target.y - now.y;
    return { x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100, width, height };
  }
  return { x: Math.round(x), y: Math.round(y), width, height };
}

/** Angle (deg) of the pointer around the middle of the box, 0 = straight up. */
export function angleAround(center: Pt, pt: Pt): number {
  return (Math.atan2(pt.y - center.y, pt.x - center.x) * 180) / Math.PI + 90;
}

/** New rotation + position so the layer turns around the middle of its visible box. */
export function rotateLayerAround(
  origin: Layer,
  box: Rect,
  startAngle: number,
  pt: Pt,
  snap: boolean,
): Pick<Layer, "x" | "y" | "rotation"> {
  const c = layerCenter(origin);
  const mid: Pt = { x: box.x + box.w / 2, y: box.y + box.h / 2 };
  const midScreen = rotatePt(mid, c, origin.rotation);
  let rotation = origin.rotation + (angleAround(midScreen, pt) - startAngle);
  if (snap) rotation = Math.round(rotation / 15) * 15;
  rotation = normalizeDeg(rotation);
  const after = rotatePt(mid, c, rotation);
  return {
    rotation,
    x: Math.round((origin.x + midScreen.x - after.x) * 100) / 100,
    y: Math.round((origin.y + midScreen.y - after.y) * 100) / 100,
  };
}
