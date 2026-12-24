/** Live pixel buffers keyed by layer id — kept outside React/zustand for 60fps drawing. */

const canvases = new Map<string, HTMLCanvasElement>();

export function getLayerCanvas(layerId: string): HTMLCanvasElement | null {
  return canvases.get(layerId) ?? null;
}

export function ensureLayerCanvas(
  layerId: string,
  width: number,
  height: number,
): HTMLCanvasElement {
  let c = canvases.get(layerId);
  if (!c) {
    c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(width));
    c.height = Math.max(1, Math.round(height));
    canvases.set(layerId, c);
  } else if (c.width !== width || c.height !== height) {
    const next = document.createElement("canvas");
    next.width = Math.max(1, Math.round(width));
    next.height = Math.max(1, Math.round(height));
    const ctx = next.getContext("2d");
    ctx?.drawImage(c, 0, 0);
    canvases.set(layerId, next);
    c = next;
  }
  return c;
}

export function setLayerCanvas(layerId: string, canvas: HTMLCanvasElement) {
  canvases.set(layerId, canvas);
}

export function deleteLayerCanvas(layerId: string) {
  canvases.delete(layerId);
}

export function clearAllLayerCanvases() {
  canvases.clear();
}

export function cloneLayerCanvas(fromId: string, toId: string): HTMLCanvasElement | null {
  const src = canvases.get(fromId);
  if (!src) return null;
  const dst = document.createElement("canvas");
  dst.width = src.width;
  dst.height = src.height;
  dst.getContext("2d")?.drawImage(src, 0, 0);
  canvases.set(toId, dst);
  return dst;
}

export async function hydrateLayerFromDataUrl(
  layerId: string,
  dataUrl: string,
  width: number,
  height: number,
): Promise<void> {
  const canvas = ensureLayerCanvas(layerId, width, height);
  const img = new Image();
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error("Failed to load layer image"));
    img.src = dataUrl;
  });
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
}

export function layerToDataUrl(layerId: string): string | null {
  const c = canvases.get(layerId);
  return c ? c.toDataURL("image/png") : null;
}

export function fillLayer(
  layerId: string,
  width: number,
  height: number,
  color: string | null,
) {
  const c = ensureLayerCanvas(layerId, width, height);
  const ctx = c.getContext("2d");
  if (!ctx) return;
  ctx.clearRect(0, 0, c.width, c.height);
  if (color) {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, c.width, c.height);
  }
}
