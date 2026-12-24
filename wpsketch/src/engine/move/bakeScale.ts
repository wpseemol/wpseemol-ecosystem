import type { Layer } from "@/types/editor";
import { getLayerCanvas, setLayerCanvas } from "../layerCanvas";

/**
 * While a handle is dragged the layer canvas is just drawn bigger or smaller. On release the
 * pixels are resampled to the new size so brushes, filters and selections line up 1:1 again.
 */
export function bakeScale(layer: Layer) {
  if (layer.kind !== "raster") return;
  const canvas = getLayerCanvas(layer.id);
  if (!canvas) return;
  const w = Math.max(1, Math.round(layer.width));
  const h = Math.max(1, Math.round(layer.height));
  if (canvas.width === w && canvas.height === h) return;
  const next = document.createElement("canvas");
  next.width = w;
  next.height = h;
  const ctx = next.getContext("2d");
  if (!ctx) return;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(canvas, 0, 0, w, h);
  setLayerCanvas(layer.id, next);
}
