import { ensureLayerCanvas, getLayerCanvas } from "./layerCanvas";

export function paintBrushStroke(
  layerId: string,
  layerX: number,
  layerY: number,
  points: { x: number; y: number }[],
  opts: {
    size: number;
    hardness: number;
    opacity: number;
    flow: number;
    color: string;
    erase?: boolean;
  },
) {
  const canvas = getLayerCanvas(layerId);
  if (!canvas || points.length === 0) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const soft = Math.max(0.05, 1 - opts.hardness / 100);
  ctx.save();
  ctx.globalAlpha = (opts.opacity / 100) * (opts.flow / 100);
  ctx.globalCompositeOperation = opts.erase ? "destination-out" : "source-over";
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = opts.erase ? "rgba(0,0,0,1)" : opts.color;
  ctx.lineWidth = opts.size;
  ctx.shadowBlur = opts.size * soft * 0.6;
  ctx.shadowColor = opts.erase ? "rgba(0,0,0,1)" : opts.color;

  ctx.beginPath();
  const first = points[0];
  ctx.moveTo(first.x - layerX, first.y - layerY);
  for (let i = 1; i < points.length; i++) {
    ctx.lineTo(points[i].x - layerX, points[i].y - layerY);
  }
  if (points.length === 1) {
    ctx.lineTo(first.x - layerX + 0.01, first.y - layerY);
  }
  ctx.stroke();
  ctx.restore();
}

export function cloneStampStroke(
  layerId: string,
  layerX: number,
  layerY: number,
  points: { x: number; y: number }[],
  source: { x: number; y: number },
  size: number,
  opacity: number,
) {
  const canvas = getLayerCanvas(layerId);
  if (!canvas || points.length === 0) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const src = document.createElement("canvas");
  src.width = canvas.width;
  src.height = canvas.height;
  src.getContext("2d")?.drawImage(canvas, 0, 0);

  const r = size / 2;
  for (const p of points) {
    const dx = p.x - points[0].x;
    const dy = p.y - points[0].y;
    const sx = source.x - layerX + dx - r;
    const sy = source.y - layerY + dy - r;
    const dxDest = p.x - layerX - r;
    const dyDest = p.y - layerY - r;
    ctx.save();
    ctx.globalAlpha = opacity / 100;
    ctx.beginPath();
    ctx.arc(p.x - layerX, p.y - layerY, r, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(src, sx, sy, size, size, dxDest, dyDest, size, size);
    ctx.restore();
  }
}

export function floodFill(
  layerId: string,
  layerW: number,
  layerH: number,
  docX: number,
  docY: number,
  layerOffsetX: number,
  layerOffsetY: number,
  fillColor: string,
  tolerance: number,
) {
  const canvas = ensureLayerCanvas(layerId, layerW, layerH);
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const x = Math.floor(docX - layerOffsetX);
  const y = Math.floor(docY - layerOffsetY);
  if (x < 0 || y < 0 || x >= canvas.width || y >= canvas.height) return;

  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const data = img.data;
  const start = (y * canvas.width + x) * 4;
  const tr = data[start];
  const tg = data[start + 1];
  const tb = data[start + 2];
  const ta = data[start + 3];

  const parsed = parseColor(fillColor);
  const match = (i: number) => {
    return (
      Math.abs(data[i] - tr) <= tolerance &&
      Math.abs(data[i + 1] - tg) <= tolerance &&
      Math.abs(data[i + 2] - tb) <= tolerance &&
      Math.abs(data[i + 3] - ta) <= tolerance
    );
  };

  const stack = [[x, y]];
  const seen = new Uint8Array(canvas.width * canvas.height);
  while (stack.length) {
    const [cx, cy] = stack.pop()!;
    const idx = cy * canvas.width + cx;
    if (seen[idx]) continue;
    seen[idx] = 1;
    const i = idx * 4;
    if (!match(i)) continue;
    data[i] = parsed.r;
    data[i + 1] = parsed.g;
    data[i + 2] = parsed.b;
    data[i + 3] = parsed.a;
    if (cx > 0) stack.push([cx - 1, cy]);
    if (cx < canvas.width - 1) stack.push([cx + 1, cy]);
    if (cy > 0) stack.push([cx, cy - 1]);
    if (cy < canvas.height - 1) stack.push([cx, cy + 1]);
  }
  ctx.putImageData(img, 0, 0);
}

export function magicWandSelect(
  layerId: string,
  layerOffsetX: number,
  layerOffsetY: number,
  docX: number,
  docY: number,
  tolerance: number,
): { bounds: { x: number; y: number; w: number; h: number }; mask: HTMLCanvasElement } | null {
  const canvas = getLayerCanvas(layerId);
  if (!canvas) return null;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const x = Math.floor(docX - layerOffsetX);
  const y = Math.floor(docY - layerOffsetY);
  if (x < 0 || y < 0 || x >= canvas.width || y >= canvas.height) return null;
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const data = img.data;
  const start = (y * canvas.width + x) * 4;
  const tr = data[start];
  const tg = data[start + 1];
  const tb = data[start + 2];
  const ta = data[start + 3];
  let minX = x,
    minY = y,
    maxX = x,
    maxY = y;
  const stack = [[x, y]];
  const seen = new Uint8Array(canvas.width * canvas.height);
  const mask = document.createElement("canvas");
  mask.width = canvas.width;
  mask.height = canvas.height;
  const mctx = mask.getContext("2d");
  const maskImg = mctx?.createImageData(canvas.width, canvas.height);
  while (stack.length) {
    const [cx, cy] = stack.pop()!;
    const idx = cy * canvas.width + cx;
    if (seen[idx]) continue;
    seen[idx] = 1;
    const i = idx * 4;
    if (
      Math.abs(data[i] - tr) > tolerance ||
      Math.abs(data[i + 1] - tg) > tolerance ||
      Math.abs(data[i + 2] - tb) > tolerance ||
      Math.abs(data[i + 3] - ta) > tolerance
    )
      continue;
    minX = Math.min(minX, cx);
    minY = Math.min(minY, cy);
    maxX = Math.max(maxX, cx);
    maxY = Math.max(maxY, cy);
    if (maskImg) {
      maskImg.data[i] = 255;
      maskImg.data[i + 1] = 255;
      maskImg.data[i + 2] = 255;
      maskImg.data[i + 3] = 255;
    }
    if (cx > 0) stack.push([cx - 1, cy]);
    if (cx < canvas.width - 1) stack.push([cx + 1, cy]);
    if (cy > 0) stack.push([cx, cy - 1]);
    if (cy < canvas.height - 1) stack.push([cx, cy + 1]);
  }
  if (mctx && maskImg) mctx.putImageData(maskImg, 0, 0);
  return {
    bounds: {
      x: minX + layerOffsetX,
      y: minY + layerOffsetY,
      w: maxX - minX + 1,
      h: maxY - minY + 1,
    },
    mask,
  };
}

export function sampleColor(
  layerId: string,
  layerOffsetX: number,
  layerOffsetY: number,
  docX: number,
  docY: number,
): string | null {
  const canvas = getLayerCanvas(layerId);
  if (!canvas) return null;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const x = Math.floor(docX - layerOffsetX);
  const y = Math.floor(docY - layerOffsetY);
  if (x < 0 || y < 0 || x >= canvas.width || y >= canvas.height) return null;
  const [r, g, b, a] = ctx.getImageData(x, y, 1, 1).data;
  if (a === 0) return null;
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

export function paintGradient(
  layerId: string,
  layerW: number,
  layerH: number,
  layerX: number,
  layerY: number,
  from: { x: number; y: number },
  to: { x: number; y: number },
  colorA: string,
  colorB: string,
  mode: "linear" | "radial",
) {
  const canvas = ensureLayerCanvas(layerId, layerW, layerH);
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const x0 = from.x - layerX;
  const y0 = from.y - layerY;
  const x1 = to.x - layerX;
  const y1 = to.y - layerY;
  let grad: CanvasGradient;
  if (mode === "radial") {
    const r = Math.hypot(x1 - x0, y1 - y0) || 1;
    grad = ctx.createRadialGradient(x0, y0, 0, x0, y0, r);
  } else {
    grad = ctx.createLinearGradient(x0, y0, x1, y1);
  }
  grad.addColorStop(0, colorA);
  grad.addColorStop(1, colorB);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
}

export function localBlurSharpen(
  layerId: string,
  layerX: number,
  layerY: number,
  points: { x: number; y: number }[],
  size: number,
  mode: "blur" | "sharpen",
) {
  const canvas = getLayerCanvas(layerId);
  if (!canvas || !points.length) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  for (const p of points) {
    const x = Math.floor(p.x - layerX - size / 2);
    const y = Math.floor(p.y - layerY - size / 2);
    const w = Math.ceil(size);
    const h = Math.ceil(size);
    if (x + w < 0 || y + h < 0 || x >= canvas.width || y >= canvas.height) continue;
    const sx = Math.max(0, x);
    const sy = Math.max(0, y);
    const sw = Math.min(canvas.width - sx, w);
    const sh = Math.min(canvas.height - sy, h);
    if (mode === "blur") {
      ctx.save();
      ctx.filter = "blur(1.5px)";
      ctx.drawImage(canvas, sx, sy, sw, sh, sx, sy, sw, sh);
      ctx.restore();
    } else {
      ctx.save();
      ctx.globalCompositeOperation = "overlay";
      ctx.globalAlpha = 0.15;
      ctx.drawImage(canvas, sx, sy, sw, sh, sx, sy, sw, sh);
      ctx.restore();
    }
  }
}

function parseColor(color: string): { r: number; g: number; b: number; a: number } {
  if (color.startsWith("#")) {
    const hex = color.slice(1);
    const full =
      hex.length === 3
        ? hex
            .split("")
            .map((c) => c + c)
            .join("")
        : hex;
    return {
      r: parseInt(full.slice(0, 2), 16),
      g: parseInt(full.slice(2, 4), 16),
      b: parseInt(full.slice(4, 6), 16),
      a: 255,
    };
  }
  const m = color.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
  if (m) return { r: +m[1], g: +m[2], b: +m[3], a: 255 };
  return { r: 0, g: 0, b: 0, a: 255 };
}
