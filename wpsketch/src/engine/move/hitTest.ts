import { isLayerLocked, isLayerShown } from "../layerTree";
import { getLayerCanvas } from "../layerCanvas";
import type { EditorDocument, Layer } from "@/types/editor";
import { layerCenter, layerFrame, pointInRect, rotatePt, type Pt } from "./geometry";

/** True when a visible pixel of `layer` is under the document point. */
export function hitLayerPixel(layer: Layer, pt: Pt): boolean {
  if (layer.kind === "group" || layer.opacity <= 0) return false;
  const local = rotatePt(pt, layerCenter(layer), -layer.rotation);
  if (!pointInRect(local, layerFrame(layer))) return false;
  if (layer.kind !== "raster") return true;

  const canvas = getLayerCanvas(layer.id);
  if (!canvas) return false;
  const px = Math.floor(((local.x - layer.x) / layer.width) * canvas.width);
  const py = Math.floor(((local.y - layer.y) / layer.height) * canvas.height);
  if (px < 0 || py < 0 || px >= canvas.width || py >= canvas.height) return false;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  return !!ctx && ctx.getImageData(px, py, 1, 1).data[3] > 0;
}

/**
 * Topmost unlocked shape whose boundary contains the point.
 * The Shape tool moves that shape; a drag that starts outside every shape draws a new one.
 */
export function pickShapeAt(doc: EditorDocument, pt: Pt): Layer | null {
  for (const layer of doc.layers) {
    if (layer.kind !== "shape" || !layer.shape) continue;
    if (!isLayerShown(doc.layers, layer) || isLayerLocked(doc.layers, layer)) continue;
    const local = rotatePt(pt, layerCenter(layer), -layer.rotation);
    const pad = Math.max(3, layer.shape.strokeWidth);
    const frame = layerFrame(layer);
    if (
      pointInRect(local, {
        x: frame.x - pad,
        y: frame.y - pad,
        w: frame.w + pad * 2,
        h: frame.h + pad * 2,
      })
    ) {
      return layer;
    }
  }
  return null;
}

/** Topmost shown layer with a pixel under the point (what Auto-Select picks). */
export function pickLayerAt(doc: EditorDocument, pt: Pt): Layer | null {
  for (const layer of doc.layers) {
    if (layer.kind === "group" || !isLayerShown(doc.layers, layer)) continue;
    if (hitLayerPixel(layer, pt)) return layer;
  }
  return null;
}

/** Outermost group around a layer, for Auto-Select: Group. */
export function topGroupOf(layers: Layer[], layer: Layer): Layer | null {
  let top: Layer | null = null;
  let cur = layer;
  for (let i = 0; i < 64 && cur.parentId; i++) {
    const parent = layers.find((l) => l.id === cur.parentId);
    if (!parent || parent.kind !== "group") break;
    top = parent;
    cur = parent;
  }
  return top;
}
