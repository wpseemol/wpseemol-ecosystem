import type { Layer } from "@/types/editor";
import { getLayerCanvas } from "../layerCanvas";
import { layerFrame, type Rect } from "./geometry";

/**
 * Photoshop frames a layer by its visible pixels, not its whole canvas. This finds the box of
 * non-transparent pixels, cached per canvas until the document changes.
 */

let tick = 0;
let frozen = false;

/** Called by the store whenever the document changes. */
export function setBoundsTick(t: number) {
  if (!frozen) tick = t;
}

/**
 * A drag changes the document every frame without touching pixels, so boxes are kept as they were
 * until it ends. Pass the current tick when unfreezing.
 */
export function freezeBounds(on: boolean, currentTick = tick) {
  frozen = on;
  if (!on) tick = currentTick;
}

const cache = new WeakMap<HTMLCanvasElement, { tick: number; box: Rect | null }>();

/** Box of pixels with any alpha, in canvas pixels; null when the canvas is empty. */
export function opaqueBounds(canvas: HTMLCanvasElement): Rect | null {
  const hit = cache.get(canvas);
  if (hit && hit.tick === tick) return hit.box;

  const { width: w, height: h } = canvas;
  let box: Rect | null = null;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (ctx && w > 0 && h > 0) {
    const px = new Uint32Array(ctx.getImageData(0, 0, w, h).data.buffer);
    const alphaMask = new Uint8Array(new Uint32Array([0xff000000]).buffer)[3] === 0xff ? 0xff000000 : 0x000000ff;
    const rowHas = (y: number) => {
      for (let x = 0, i = y * w; x < w; x++, i++) if (px[i] & alphaMask) return true;
      return false;
    };
    let top = 0;
    while (top < h && !rowHas(top)) top++;
    if (top < h) {
      let bottom = h - 1;
      while (bottom > top && !rowHas(bottom)) bottom--;
      let left = w;
      let right = -1;
      for (let y = top; y <= bottom; y++) {
        const base = y * w;
        for (let x = 0; x < left; x++) {
          if (px[base + x] & alphaMask) {
            left = x;
            break;
          }
        }
        for (let x = w - 1; x > right; x--) {
          if (px[base + x] & alphaMask) {
            right = x;
            break;
          }
        }
      }
      box = { x: left, y: top, w: right - left + 1, h: bottom - top + 1 };
    }
  }
  cache.set(canvas, { tick, box });
  return box;
}

/** Visible box of a layer in document space (before rotation), or null when it has no pixels. */
export function layerBox(layer: Layer): Rect | null {
  if (layer.kind === "group") return null;
  if (layer.kind !== "raster") return layerFrame(layer);
  const canvas = getLayerCanvas(layer.id);
  if (!canvas) return layerFrame(layer);
  const b = opaqueBounds(canvas);
  if (!b) return null;
  const sx = layer.width / canvas.width;
  const sy = layer.height / canvas.height;
  return { x: layer.x + b.x * sx, y: layer.y + b.y * sy, w: b.w * sx, h: b.h * sy };
}
