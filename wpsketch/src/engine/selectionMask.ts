import type { EditorDocument, SelectionMode, SelectionState } from "@/types/editor";
import { pointInPolygon, pointInRect, type Pt } from "./move/geometry";

const cache = new Map<string, HTMLCanvasElement>();
const outlines = new Map<string, Path2D>();
/** Masks whose pixels are actually painted. An empty placeholder must not be outlined. */
const readyMasks = new Set<string>();
let notifyReady: (() => void) | null = null;

function maskKey(sel: SelectionState) {
  return sel.maskDataUrl ?? "";
}

export function setSelectionMaskNotify(fn: (() => void) | null) {
  notifyReady = fn;
}

function copyCanvas(src: HTMLCanvasElement) {
  const canvas = document.createElement("canvas");
  canvas.width = src.width;
  canvas.height = src.height;
  canvas.getContext("2d")?.drawImage(src, 0, 0);
  return canvas;
}

function hydrateMask(url: string, canvas: HTMLCanvasElement) {
  const img = new Image();
  img.onload = () => {
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0);
    cache.set(url, canvas);
    readyMasks.add(url);
    outlines.delete(url);
    notifyReady?.();
  };
  img.src = url;
}

/** Document-sized alpha mask for a selection, or null when nothing is selected. */
export function selectionMaskReady(sel: SelectionState) {
  return !sel.maskDataUrl || readyMasks.has(sel.maskDataUrl);
}

export function selectionMaskCanvas(doc: EditorDocument, sel: SelectionState): HTMLCanvasElement | null {
  if (sel.kind === "none" || !sel.bounds) return null;
  if (sel.maskDataUrl) {
    const hit = cache.get(maskKey(sel));
    if (hit) return hit;
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, doc.width);
    canvas.height = Math.max(1, doc.height);
    cache.set(sel.maskDataUrl, canvas);
    hydrateMask(sel.maskDataUrl, canvas);
    return canvas;
  }
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, doc.width);
  canvas.height = Math.max(1, doc.height);
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  paintSelection(ctx, sel);
  if (sel.feather && sel.feather > 0) blurAlpha(canvas, sel.feather);
  return canvas;
}

export function rememberMask(sel: SelectionState, canvas: HTMLCanvasElement) {
  const url = canvas.toDataURL("image/png");
  cache.set(url, canvas);
  readyMasks.add(url);
  outlines.delete(url);
  return url;
}

function paintSelection(ctx: CanvasRenderingContext2D, sel: SelectionState) {
  const b = sel.bounds;
  if (!b) return;
  ctx.fillStyle = "#fff";
  ctx.beginPath();
  if (sel.path && sel.path.length > 2) {
    sel.path.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.closePath();
    ctx.fill();
    return;
  }
  if (sel.kind === "ellipse") {
    ctx.ellipse(b.x + b.w / 2, b.y + b.h / 2, Math.abs(b.w) / 2, Math.abs(b.h) / 2, 0, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  ctx.fillRect(b.x, b.y, b.w, b.h);
}

function blurAlpha(canvas: HTMLCanvasElement, radius: number) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const copy = copyCanvas(canvas);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.filter = `blur(${Math.max(0.5, radius)}px)`;
  ctx.drawImage(copy, 0, 0);
  ctx.filter = "none";
}

export function boundsFromMask(canvas: HTMLCanvasElement): SelectionState["bounds"] {
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  const { width: w, height: h } = canvas;
  const data = ctx.getImageData(0, 0, w, h).data;
  let minX = w;
  let minY = h;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] < 8) continue;
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
  }
  if (maxX < 0) return null;
  return { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 };
}

export function pointInMask(canvas: HTMLCanvasElement, pt: Pt): boolean {
  const x = Math.floor(pt.x);
  const y = Math.floor(pt.y);
  if (x < 0 || y < 0 || x >= canvas.width || y >= canvas.height) return false;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  return !!ctx && ctx.getImageData(x, y, 1, 1).data[3] > 12;
}

export function pointInSelection(doc: EditorDocument | null, sel: SelectionState, pt: Pt): boolean {
  if (sel.kind === "none" || !sel.bounds) return false;
  if (sel.maskDataUrl && doc) {
    const mask = selectionMaskCanvas(doc, sel);
    return !!mask && pointInMask(mask, pt);
  }
  if (sel.path && sel.path.length > 2) return pointInPolygon(pt, sel.path);
  if (!pointInRect(pt, sel.bounds)) return false;
  if (sel.kind === "ellipse") {
    const b = sel.bounds;
    const dx = (pt.x - (b.x + b.w / 2)) / (b.w / 2 || 1);
    const dy = (pt.y - (b.y + b.h / 2)) / (b.h / 2 || 1);
    return dx * dx + dy * dy <= 1;
  }
  return true;
}

/** Paint an existing maskDataUrl onto a fresh document canvas (sync if cached). */
export function canvasFromSelection(doc: EditorDocument, sel: SelectionState): HTMLCanvasElement | null {
  return selectionMaskCanvas(doc, sel);
}

export function combineSelections(
  doc: EditorDocument,
  current: SelectionState,
  incoming: SelectionState,
  mode: SelectionMode,
): SelectionState {
  if (mode === "new" || current.kind === "none") return applyFeather(doc, incoming);
  // A mask restored from disk is an empty placeholder until its pixels decode.
  // Combining against that placeholder would drop the selection already on the canvas.
  if (!selectionMaskReady(current) || !selectionMaskReady(incoming)) {
    canvasFromSelection(doc, current);
    canvasFromSelection(doc, incoming);
    return current;
  }
  const a = canvasFromSelection(doc, current);
  const b = canvasFromSelection(doc, incoming);
  if (!a || !b) return current;
  const out = document.createElement("canvas");
  out.width = doc.width;
  out.height = doc.height;
  const ctx = out.getContext("2d");
  if (!ctx) return incoming;
  if (mode === "add") {
    ctx.drawImage(a, 0, 0);
    ctx.drawImage(b, 0, 0);
  } else if (mode === "subtract") {
    ctx.drawImage(a, 0, 0);
    ctx.globalCompositeOperation = "destination-out";
    ctx.drawImage(b, 0, 0);
  } else if (mode === "exclude") {
    ctx.drawImage(a, 0, 0);
    ctx.globalCompositeOperation = "xor";
    ctx.drawImage(b, 0, 0);
  } else {
    ctx.drawImage(a, 0, 0);
    ctx.globalCompositeOperation = "destination-in";
    ctx.drawImage(b, 0, 0);
  }
  const bounds = boundsFromMask(out);
  if (!bounds) return { kind: "none", bounds: null, path: null, maskDataUrl: null };
  const maskDataUrl = rememberMask({ kind: "mask", bounds, path: null, maskDataUrl: null }, out);
  return { kind: "mask", bounds, path: null, maskDataUrl, feather: 0 };
}

/** Drop partial edge pixels so an ellipse or lasso keeps a hard selection edge. */
export function hardenSelection(doc: EditorDocument, sel: SelectionState): SelectionState {
  if (sel.kind === "none" || sel.kind === "rect" || !sel.bounds) return sel;
  const src = selectionMaskCanvas(doc, { ...sel, feather: 0 });
  const ctx = src?.getContext("2d", { willReadFrequently: true });
  if (!src || !ctx) return sel;
  const canvas = copyCanvas(src);
  const hard = canvas.getContext("2d", { willReadFrequently: true });
  if (!hard) return sel;
  const image = hard.getImageData(0, 0, canvas.width, canvas.height);
  for (let i = 3; i < image.data.length; i += 4) image.data[i] = image.data[i] >= 128 ? 255 : 0;
  hard.putImageData(image, 0, 0);
  const bounds = boundsFromMask(canvas) ?? sel.bounds;
  const maskDataUrl = rememberMask(sel, canvas);
  return { kind: "mask", bounds, path: null, maskDataUrl, feather: 0 };
}

export function applyFeather(doc: EditorDocument, sel: SelectionState, feather = sel.feather ?? 0): SelectionState {
  if (sel.kind === "none" || feather <= 0) return { ...sel, feather: feather || 0 };
  const src = selectionMaskCanvas(doc, { ...sel, feather: 0 });
  if (!src) return sel;
  const canvas = copyCanvas(src);
  blurAlpha(canvas, feather);
  const bounds = boundsFromMask(canvas) ?? sel.bounds;
  const maskDataUrl = rememberMask(sel, canvas);
  return { kind: "mask", bounds, path: null, maskDataUrl, feather };
}

export function morphSelection(doc: EditorDocument, sel: SelectionState, radius: number): SelectionState {
  if (sel.kind === "none" || !radius) return sel;
  const src = canvasFromSelection(doc, sel);
  if (!src) return sel;
  const canvas = morphMask(copyCanvas(src), radius);
  const bounds = boundsFromMask(canvas);
  if (!bounds) return { kind: "none", bounds: null, path: null, maskDataUrl: null };
  const maskDataUrl = rememberMask(sel, canvas);
  return { kind: "mask", bounds, path: null, maskDataUrl, feather: sel.feather ?? 0 };
}

function morphMask(canvas: HTMLCanvasElement, radius: number) {
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return canvas;
  const { width: w, height: h } = canvas;
  const src = ctx.getImageData(0, 0, w, h);
  const dilate = radius > 0;
  const r = Math.abs(Math.round(radius));
  const tmp = new Uint8ClampedArray(src.data.length);
  const out = ctx.createImageData(w, h);
  const alphaAt = (data: Uint8ClampedArray, x: number, y: number) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return dilate ? 0 : 255;
    return data[(y * w + x) * 4 + 3];
  };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let best = dilate ? 0 : 255;
      for (let k = -r; k <= r; k++) {
        const a = alphaAt(src.data, x + k, y);
        best = dilate ? Math.max(best, a) : Math.min(best, a);
      }
      const i = (y * w + x) * 4;
      tmp[i] = 255;
      tmp[i + 1] = 255;
      tmp[i + 2] = 255;
      tmp[i + 3] = best;
    }
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let best = dilate ? 0 : 255;
      for (let k = -r; k <= r; k++) {
        const a = alphaAt(tmp, x, y + k);
        best = dilate ? Math.max(best, a) : Math.min(best, a);
      }
      const i = (y * w + x) * 4;
      out.data[i] = 255;
      out.data[i + 1] = 255;
      out.data[i + 2] = 255;
      out.data[i + 3] = best;
    }
  }
  ctx.putImageData(out, 0, 0);
  return canvas;
}

export function translateMask(doc: EditorDocument, sel: SelectionState, dx: number, dy: number): SelectionState {
  if (!sel.maskDataUrl || (!dx && !dy)) return sel;
  const src = canvasFromSelection(doc, sel);
  if (!src) return sel;
  const out = document.createElement("canvas");
  out.width = doc.width;
  out.height = doc.height;
  out.getContext("2d")?.drawImage(src, dx, dy);
  const bounds = sel.bounds && { ...sel.bounds, x: sel.bounds.x + dx, y: sel.bounds.y + dy };
  const maskDataUrl = rememberMask(sel, out);
  return { ...sel, bounds, maskDataUrl };
}

export function clipLayerToSelection(
  layerCanvas: HTMLCanvasElement,
  layerX: number,
  layerY: number,
  doc: EditorDocument,
  sel: SelectionState,
) {
  if (sel.kind === "none") return;
  const mask = canvasFromSelection(doc, sel);
  if (!mask) return;
  const ctx = layerCanvas.getContext("2d");
  if (!ctx) return;
  ctx.save();
  ctx.globalCompositeOperation = "destination-in";
  ctx.drawImage(mask, -layerX, -layerY);
  ctx.restore();
}

/** Cached outline of a document mask, for marching ants. */
export function maskOutline(doc: EditorDocument, sel: SelectionState): Path2D | null {
  if (!sel.maskDataUrl) return null;
  const hit = outlines.get(sel.maskDataUrl);
  if (hit) return hit;
  // The data URL decodes asynchronously. Tracing the empty placeholder would cache a blank outline.
  if (!readyMasks.has(sel.maskDataUrl)) {
    canvasFromSelection(doc, sel);
    return null;
  }
  const canvas = canvasFromSelection(doc, sel);
  const ctx = canvas?.getContext("2d", { willReadFrequently: true });
  if (!canvas || !ctx) return null;
  const { width: w, height: h } = canvas;
  const data = ctx.getImageData(0, 0, w, h).data;
  const inside = (x: number, y: number) =>
    x >= 0 && y >= 0 && x < w && y < h && data[(y * w + x) * 4 + 3] > 128;
  const path = new Path2D();
  let edges = 0;
  // Merge touching edge pixels into runs. One-pixel segments are shorter than the
  // marching-ant dash, so a combined selection would otherwise look broken or blink.
  const strokeRuns = (horizontal: boolean, shift: number, edge: (x: number, y: number) => boolean) => {
    const outer = horizontal ? h : w;
    const inner = horizontal ? w : h;
    for (let a = 0; a < outer; a++) {
      let start = -1;
      for (let b = 0; b <= inner; b++) {
        const on = b < inner && (horizontal ? edge(b, a) : edge(a, b));
        if (on && start < 0) start = b;
        if (!on && start >= 0) {
          if (horizontal) {
            path.moveTo(start, a + shift);
            path.lineTo(b, a + shift);
          } else {
            path.moveTo(a + shift, start);
            path.lineTo(a + shift, b);
          }
          edges++;
          start = -1;
        }
      }
    }
  };
  strokeRuns(true, 0, (x, y) => inside(x, y) && !inside(x, y - 1));
  strokeRuns(true, 1, (x, y) => inside(x, y) && !inside(x, y + 1));
  strokeRuns(false, 0, (x, y) => inside(x, y) && !inside(x - 1, y));
  strokeRuns(false, 1, (x, y) => inside(x, y) && !inside(x + 1, y));
  // An empty path is still truthy, and drawing it would hide the selection until the next outline.
  if (!edges) return null;
  outlines.set(sel.maskDataUrl, path);
  return path;
}

/** Move a selection by whole pixels, including a combined mask. */
export function translateSelection(
  doc: EditorDocument,
  sel: SelectionState,
  dx: number,
  dy: number,
): SelectionState {
  if (sel.kind === "none" || (!dx && !dy)) return sel;
  if (sel.maskDataUrl) return translateMask(doc, sel, dx, dy);
  return {
    ...sel,
    bounds: sel.bounds ? { ...sel.bounds, x: sel.bounds.x + dx, y: sel.bounds.y + dy } : null,
    path: sel.path ? sel.path.map((p) => ({ x: p.x + dx, y: p.y + dy })) : null,
  };
}
