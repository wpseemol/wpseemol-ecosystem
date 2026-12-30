import type { EditorDocument, Layer, SelectionState } from "@/types/editor";
import { getLayerCanvas } from "../layerCanvas";
import { canvasFromSelection, translateMask } from "../selectionMask";
import { pointInPolygon, pointInRect, type Pt } from "./geometry";

/**
 * Move tool with a selection: the selected pixels of the active layer float and move
 * (Alt copies them). Works on the layer's own canvas, so undo and export just work.
 */

export type PixelMove = {
  canvas: HTMLCanvasElement;
  /** Layer pixels as they were when the drag began */
  snapshot: HTMLCanvasElement;
  /** Just the selected pixels */
  floating: HTMLCanvasElement;
  /** Where `floating` sits in the layer canvas */
  at: Pt;
  sel: SelectionState;
  /** Document -> canvas offset */
  off: Pt;
  mask: HTMLCanvasElement | null;
};

/** Only unscaled, unrotated raster layers can be edited pixel for pixel. */
export function canPixelMove(layer: Layer | null | undefined): layer is Layer {
  if (!layer || layer.kind !== "raster" || layer.locked || layer.rotation) return false;
  const c = getLayerCanvas(layer.id);
  return !!c && c.width === layer.width && c.height === layer.height;
}

export function pointInSelection(sel: SelectionState, pt: Pt): boolean {
  const b = sel.bounds;
  if (!b) return false;
  if (sel.maskDataUrl) {
    // Combined / feathered selections keep a document mask; bounds are only the outer box.
    return pointInRect(pt, b);
  }
  if (sel.path && sel.path.length > 2) return pointInPolygon(pt, sel.path);
  if (!pointInRect(pt, b)) return false;
  if (sel.kind === "ellipse") {
    const dx = (pt.x - (b.x + b.w / 2)) / (b.w / 2 || 1);
    const dy = (pt.y - (b.y + b.h / 2)) / (b.h / 2 || 1);
    return dx * dx + dy * dy <= 1;
  }
  return true;
}

function trace(ctx: CanvasRenderingContext2D, sel: SelectionState, off: Pt) {
  const b = sel.bounds!;
  ctx.beginPath();
  if (sel.path && sel.path.length > 2) {
    sel.path.forEach((p, i) => (i ? ctx.lineTo(p.x + off.x, p.y + off.y) : ctx.moveTo(p.x + off.x, p.y + off.y)));
    ctx.closePath();
  } else if (sel.kind === "ellipse") {
    ctx.ellipse(b.x + b.w / 2 + off.x, b.y + b.h / 2 + off.y, Math.abs(b.w) / 2, Math.abs(b.h) / 2, 0, 0, Math.PI * 2);
  } else {
    // Whole pixels, so a rectangle selection lifts exactly the pixels you see inside it.
    const x0 = Math.round(b.x + off.x);
    const y0 = Math.round(b.y + off.y);
    ctx.rect(x0, y0, Math.round(b.x + b.w + off.x) - x0, Math.round(b.y + b.h + off.y) - y0);
  }
}

export function beginPixelMove(layer: Layer, sel: SelectionState, doc?: EditorDocument | null): PixelMove | null {
  const canvas = getLayerCanvas(layer.id);
  const b = sel.bounds;
  if (!canvas || !b) return null;
  const off: Pt = { x: -layer.x, y: -layer.y };

  const x0 = Math.max(0, Math.floor(b.x + off.x));
  const y0 = Math.max(0, Math.floor(b.y + off.y));
  const x1 = Math.min(canvas.width, Math.ceil(b.x + b.w + off.x));
  const y1 = Math.min(canvas.height, Math.ceil(b.y + b.h + off.y));
  if (x1 <= x0 || y1 <= y0) return null;

  const snapshot = document.createElement("canvas");
  snapshot.width = canvas.width;
  snapshot.height = canvas.height;
  snapshot.getContext("2d")?.drawImage(canvas, 0, 0);

  const floating = document.createElement("canvas");
  floating.width = x1 - x0;
  floating.height = y1 - y0;
  const fctx = floating.getContext("2d");
  if (!fctx) return null;
  const mask = doc && sel.maskDataUrl ? canvasFromSelection(doc, sel) : null;
  fctx.save();
  fctx.translate(-x0, -y0);
  if (mask) {
    fctx.drawImage(snapshot, 0, 0);
    fctx.globalCompositeOperation = "destination-in";
    fctx.drawImage(mask, off.x, off.y);
  } else {
    trace(fctx, sel, off);
    fctx.clip();
    fctx.drawImage(snapshot, 0, 0);
  }
  fctx.restore();

  return { canvas, snapshot, floating, at: { x: x0, y: y0 }, sel, off, mask };
}

/** Redraws the layer with the selected pixels shifted by (dx, dy) whole pixels. */
export function updatePixelMove(pm: PixelMove, dx: number, dy: number, copy: boolean) {
  const ctx = pm.canvas.getContext("2d");
  if (!ctx) return;
  ctx.clearRect(0, 0, pm.canvas.width, pm.canvas.height);
  ctx.drawImage(pm.snapshot, 0, 0);
  if (!dx && !dy) return;
  if (!copy) {
    ctx.save();
    ctx.globalCompositeOperation = "destination-out";
    if (pm.mask) {
      ctx.drawImage(pm.mask, pm.off.x, pm.off.y);
    } else {
      trace(ctx, pm.sel, pm.off);
      ctx.fill();
    }
    ctx.restore();
  }
  ctx.drawImage(pm.floating, pm.at.x + dx, pm.at.y + dy);
}

export function movedSelection(sel: SelectionState, dx: number, dy: number, doc?: EditorDocument | null): SelectionState {
  const next = {
    ...sel,
    bounds: sel.bounds && { ...sel.bounds, x: sel.bounds.x + dx, y: sel.bounds.y + dy },
    path: sel.path && sel.path.map((p) => ({ x: p.x + dx, y: p.y + dy })),
  };
  if (doc && sel.maskDataUrl) return { ...translateMask(doc, sel, dx, dy), path: next.path };
  return next;
}
