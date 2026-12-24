import { getLayerCanvas } from "./layerCanvas";

function withImageData(
  layerId: string,
  fn: (data: ImageData, w: number, h: number) => void,
) {
  const canvas = getLayerCanvas(layerId);
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  fn(img, canvas.width, canvas.height);
  ctx.putImageData(img, 0, 0);
}

export function brightnessContrast(
  layerId: string,
  brightness: number,
  contrast: number,
) {
  const b = brightness * 2.55;
  const c = (259 * (contrast + 255)) / (255 * (259 - contrast));
  withImageData(layerId, (img) => {
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      d[i] = clamp(c * (d[i] - 128) + 128 + b);
      d[i + 1] = clamp(c * (d[i + 1] - 128) + 128 + b);
      d[i + 2] = clamp(c * (d[i + 2] - 128) + 128 + b);
    }
  });
}

export function hueSaturation(
  layerId: string,
  hue: number,
  saturation: number,
) {
  withImageData(layerId, (img) => {
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const [h, s, l] = rgbToHsl(d[i], d[i + 1], d[i + 2]);
      const nh = (h + hue / 360 + 1) % 1;
      const ns = clamp01(s + saturation / 100);
      const [r, g, b] = hslToRgb(nh, ns, l);
      d[i] = r;
      d[i + 1] = g;
      d[i + 2] = b;
    }
  });
}

export function grayscale(layerId: string) {
  withImageData(layerId, (img) => {
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const g = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      d[i] = d[i + 1] = d[i + 2] = g;
    }
  });
}

export function invert(layerId: string) {
  withImageData(layerId, (img) => {
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      d[i] = 255 - d[i];
      d[i + 1] = 255 - d[i + 1];
      d[i + 2] = 255 - d[i + 2];
    }
  });
}

export function sepia(layerId: string) {
  withImageData(layerId, (img) => {
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i];
      const g = d[i + 1];
      const b = d[i + 2];
      d[i] = clamp(0.393 * r + 0.769 * g + 0.189 * b);
      d[i + 1] = clamp(0.349 * r + 0.686 * g + 0.168 * b);
      d[i + 2] = clamp(0.272 * r + 0.534 * g + 0.131 * b);
    }
  });
}

export function gaussianBlur(layerId: string, radius: number) {
  const canvas = getLayerCanvas(layerId);
  if (!canvas || radius <= 0) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const src = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const out = ctx.createImageData(src.width, src.height);
  const r = Math.max(1, Math.round(radius));
  const kernel: number[] = [];
  let sum = 0;
  for (let i = -r; i <= r; i++) {
    const v = Math.exp(-(i * i) / (2 * r * r));
    kernel.push(v);
    sum += v;
  }
  for (let i = 0; i < kernel.length; i++) kernel[i] /= sum;

  // horizontal
  const tmp = new Uint8ClampedArray(src.data.length);
  for (let y = 0; y < src.height; y++) {
    for (let x = 0; x < src.width; x++) {
      let rSum = 0,
        gSum = 0,
        bSum = 0,
        aSum = 0;
      for (let k = -r; k <= r; k++) {
        const xx = Math.min(src.width - 1, Math.max(0, x + k));
        const idx = (y * src.width + xx) * 4;
        const w = kernel[k + r];
        rSum += src.data[idx] * w;
        gSum += src.data[idx + 1] * w;
        bSum += src.data[idx + 2] * w;
        aSum += src.data[idx + 3] * w;
      }
      const o = (y * src.width + x) * 4;
      tmp[o] = rSum;
      tmp[o + 1] = gSum;
      tmp[o + 2] = bSum;
      tmp[o + 3] = aSum;
    }
  }
  // vertical
  for (let y = 0; y < src.height; y++) {
    for (let x = 0; x < src.width; x++) {
      let rSum = 0,
        gSum = 0,
        bSum = 0,
        aSum = 0;
      for (let k = -r; k <= r; k++) {
        const yy = Math.min(src.height - 1, Math.max(0, y + k));
        const idx = (yy * src.width + x) * 4;
        const w = kernel[k + r];
        rSum += tmp[idx] * w;
        gSum += tmp[idx + 1] * w;
        bSum += tmp[idx + 2] * w;
        aSum += tmp[idx + 3] * w;
      }
      const o = (y * src.width + x) * 4;
      out.data[o] = rSum;
      out.data[o + 1] = gSum;
      out.data[o + 2] = bSum;
      out.data[o + 3] = aSum;
    }
  }
  ctx.putImageData(out, 0, 0);
}

export function sharpen(layerId: string, amount = 1) {
  const canvas = getLayerCanvas(layerId);
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const src = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const out = ctx.createImageData(src.width, src.height);
  const w = src.width;
  const h = src.height;
  const k = [0, -amount, 0, -amount, 1 + 4 * amount, -amount, 0, -amount, 0];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let r = 0,
        g = 0,
        b = 0;
      let ki = 0;
      for (let ky = -1; ky <= 1; ky++) {
        for (let kx = -1; kx <= 1; kx++) {
          const xx = Math.min(w - 1, Math.max(0, x + kx));
          const yy = Math.min(h - 1, Math.max(0, y + ky));
          const idx = (yy * w + xx) * 4;
          const kv = k[ki++];
          r += src.data[idx] * kv;
          g += src.data[idx + 1] * kv;
          b += src.data[idx + 2] * kv;
        }
      }
      const o = (y * w + x) * 4;
      out.data[o] = clamp(r);
      out.data[o + 1] = clamp(g);
      out.data[o + 2] = clamp(b);
      out.data[o + 3] = src.data[o + 3];
    }
  }
  ctx.putImageData(out, 0, 0);
}

export function vignette(layerId: string, strength = 0.55) {
  withImageData(layerId, (img, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    const max = Math.sqrt(cx * cx + cy * cy);
    const d = img.data;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const dist = Math.sqrt((x - cx) ** 2 + (y - cy) ** 2) / max;
        const factor = 1 - strength * Math.pow(dist, 2.2);
        const i = (y * w + x) * 4;
        d[i] = clamp(d[i] * factor);
        d[i + 1] = clamp(d[i + 1] * factor);
        d[i + 2] = clamp(d[i + 2] * factor);
      }
    }
  });
}

function withSource(
  layerId: string,
  fn: (src: ImageData, out: ImageData, w: number, h: number) => void,
) {
  const canvas = getLayerCanvas(layerId);
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const src = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const out = ctx.createImageData(src.width, src.height);
  fn(src, out, src.width, src.height);
  ctx.putImageData(out, 0, 0);
}

function convolve(layerId: string, kernel: number[], bias = 0) {
  withSource(layerId, (src, out, w, h) => {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        let r = 0,
          g = 0,
          b = 0,
          ki = 0;
        for (let ky = -1; ky <= 1; ky++) {
          for (let kx = -1; kx <= 1; kx++) {
            const xx = Math.min(w - 1, Math.max(0, x + kx));
            const yy = Math.min(h - 1, Math.max(0, y + ky));
            const idx = (yy * w + xx) * 4;
            const kv = kernel[ki++];
            r += src.data[idx] * kv;
            g += src.data[idx + 1] * kv;
            b += src.data[idx + 2] * kv;
          }
        }
        const o = (y * w + x) * 4;
        out.data[o] = clamp(r + bias);
        out.data[o + 1] = clamp(g + bias);
        out.data[o + 2] = clamp(b + bias);
        out.data[o + 3] = src.data[o + 3];
      }
    }
  });
}

export function emboss(layerId: string) {
  convolve(layerId, [-2, -1, 0, -1, 1, 1, 0, 1, 2], 0);
}

export function findEdges(layerId: string) {
  convolve(layerId, [-1, -1, -1, -1, 8, -1, -1, -1, -1], 0);
  invert(layerId);
}

export function addNoise(layerId: string, amount = 25) {
  withImageData(layerId, (img) => {
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const n = (Math.random() * 2 - 1) * amount * 2.55;
      d[i] = clamp(d[i] + n);
      d[i + 1] = clamp(d[i + 1] + n);
      d[i + 2] = clamp(d[i + 2] + n);
    }
  });
}

export function pixelate(layerId: string, size = 12) {
  withImageData(layerId, (img, w, h) => {
    const d = img.data;
    for (let by = 0; by < h; by += size) {
      for (let bx = 0; bx < w; bx += size) {
        let r = 0,
          g = 0,
          b = 0,
          a = 0,
          n = 0;
        const ex = Math.min(w, bx + size);
        const ey = Math.min(h, by + size);
        for (let y = by; y < ey; y++) {
          for (let x = bx; x < ex; x++) {
            const i = (y * w + x) * 4;
            r += d[i];
            g += d[i + 1];
            b += d[i + 2];
            a += d[i + 3];
            n++;
          }
        }
        for (let y = by; y < ey; y++) {
          for (let x = bx; x < ex; x++) {
            const i = (y * w + x) * 4;
            d[i] = r / n;
            d[i + 1] = g / n;
            d[i + 2] = b / n;
            d[i + 3] = a / n;
          }
        }
      }
    }
  });
}

export function posterize(layerId: string, levels = 4) {
  const step = 255 / Math.max(1, levels - 1);
  withImageData(layerId, (img) => {
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      d[i] = Math.round(d[i] / step) * step;
      d[i + 1] = Math.round(d[i + 1] / step) * step;
      d[i + 2] = Math.round(d[i + 2] / step) * step;
    }
  });
}

export function threshold(layerId: string, level = 128) {
  withImageData(layerId, (img) => {
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const v = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2] >= level ? 255 : 0;
      d[i] = d[i + 1] = d[i + 2] = v;
    }
  });
}

export function solarize(layerId: string) {
  withImageData(layerId, (img) => {
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i] > 127) d[i] = 255 - d[i];
      if (d[i + 1] > 127) d[i + 1] = 255 - d[i + 1];
      if (d[i + 2] > 127) d[i + 2] = 255 - d[i + 2];
    }
  });
}

/** Stretches levels to the full 0–255 range, clipping 0.5 % at both ends. */
export function autoLevels(layerId: string, perChannel: boolean) {
  withImageData(layerId, (img) => {
    const d = img.data;
    const hist = [new Uint32Array(256), new Uint32Array(256), new Uint32Array(256)];
    let count = 0;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] === 0) continue;
      count++;
      if (perChannel) {
        hist[0][d[i]]++;
        hist[1][d[i + 1]]++;
        hist[2][d[i + 2]]++;
      } else {
        hist[0][Math.round(0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2])]++;
      }
    }
    if (!count) return;
    const clip = count * 0.005;
    const range = (h: Uint32Array): [number, number] => {
      let lo = 0,
        hi = 255,
        acc = 0;
      while (lo < 255 && (acc += h[lo]) <= clip) lo++;
      acc = 0;
      while (hi > 0 && (acc += h[hi]) <= clip) hi--;
      return hi > lo ? [lo, hi] : [0, 255];
    };
    const ranges = perChannel ? hist.map(range) : [range(hist[0]), range(hist[0]), range(hist[0])];
    for (let i = 0; i < d.length; i += 4) {
      for (let c = 0; c < 3; c++) {
        const [lo, hi] = ranges[c];
        d[i + c] = clamp(((d[i + c] - lo) * 255) / (hi - lo));
      }
    }
  });
}

export function motionBlur(layerId: string, distance = 12) {
  const r = Math.max(1, Math.round(distance / 2));
  withSource(layerId, (src, out, w, h) => {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        let rr = 0,
          g = 0,
          b = 0,
          a = 0;
        for (let k = -r; k <= r; k++) {
          const idx = (y * w + Math.min(w - 1, Math.max(0, x + k))) * 4;
          rr += src.data[idx];
          g += src.data[idx + 1];
          b += src.data[idx + 2];
          a += src.data[idx + 3];
        }
        const n = 2 * r + 1;
        const o = (y * w + x) * 4;
        out.data[o] = rr / n;
        out.data[o + 1] = g / n;
        out.data[o + 2] = b / n;
        out.data[o + 3] = a / n;
      }
    }
  });
}

export function ripple(layerId: string, amplitude = 6, wavelength = 40) {
  withSource(layerId, (src, out, w, h) => {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const sx = Math.round(x + amplitude * Math.sin((2 * Math.PI * y) / wavelength));
        const sy = Math.round(y + amplitude * Math.sin((2 * Math.PI * x) / wavelength));
        const cx = Math.min(w - 1, Math.max(0, sx));
        const cy = Math.min(h - 1, Math.max(0, sy));
        const si = (cy * w + cx) * 4;
        const o = (y * w + x) * 4;
        out.data[o] = src.data[si];
        out.data[o + 1] = src.data[si + 1];
        out.data[o + 2] = src.data[si + 2];
        out.data[o + 3] = src.data[si + 3];
      }
    }
  });
}

export function offsetHalf(layerId: string) {
  withSource(layerId, (src, out, w, h) => {
    const dx = Math.floor(w / 2);
    const dy = Math.floor(h / 2);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const si = (((y + dy) % h) * w + ((x + dx) % w)) * 4;
        const o = (y * w + x) * 4;
        out.data[o] = src.data[si];
        out.data[o + 1] = src.data[si + 1];
        out.data[o + 2] = src.data[si + 2];
        out.data[o + 3] = src.data[si + 3];
      }
    }
  });
}

function snapshotPixels(layerId: string): Uint8ClampedArray | null {
  const canvas = getLayerCanvas(layerId);
  const ctx = canvas?.getContext("2d");
  if (!canvas || !ctx) return null;
  return ctx.getImageData(0, 0, canvas.width, canvas.height).data.slice();
}

export function highPass(layerId: string, radius = 6) {
  const original = snapshotPixels(layerId);
  if (!original) return;
  gaussianBlur(layerId, radius);
  withImageData(layerId, (img) => {
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      d[i] = clamp(original[i] - d[i] + 128);
      d[i + 1] = clamp(original[i + 1] - d[i + 1] + 128);
      d[i + 2] = clamp(original[i + 2] - d[i + 2] + 128);
      d[i + 3] = original[i + 3];
    }
  });
}

/** Keeps a sharp horizontal band in the middle and blurs toward the top and bottom. */
export function tiltShift(layerId: string, radius = 10) {
  const original = snapshotPixels(layerId);
  if (!original) return;
  gaussianBlur(layerId, radius);
  withImageData(layerId, (img, w, h) => {
    const d = img.data;
    for (let y = 0; y < h; y++) {
      const t = Math.min(1, Math.max(0, (Math.abs(y / h - 0.5) - 0.12) / 0.25));
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        for (let c = 0; c < 4; c++) d[i + c] = original[i + c] * (1 - t) + d[i + c] * t;
      }
    }
  });
}

export function clouds(layerId: string, fg: string, bg: string) {
  const canvas = getLayerCanvas(layerId);
  const ctx = canvas?.getContext("2d");
  if (!canvas || !ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  const noise = document.createElement("canvas");
  noise.width = w;
  noise.height = h;
  const nctx = noise.getContext("2d");
  if (!nctx) return;
  nctx.fillStyle = "#808080";
  nctx.fillRect(0, 0, w, h);
  nctx.imageSmoothingEnabled = true;
  nctx.imageSmoothingQuality = "high";
  for (const [cells, alpha] of [[4, 0.5], [8, 0.3], [16, 0.2], [32, 0.12], [64, 0.08]] as const) {
    const small = document.createElement("canvas");
    small.width = cells;
    small.height = Math.max(1, Math.round((cells * h) / w));
    const sctx = small.getContext("2d");
    if (!sctx) continue;
    const px = sctx.createImageData(small.width, small.height);
    for (let i = 0; i < px.data.length; i += 4) {
      const v = Math.random() * 255;
      px.data[i] = px.data[i + 1] = px.data[i + 2] = v;
      px.data[i + 3] = 255;
    }
    sctx.putImageData(px, 0, 0);
    nctx.globalAlpha = alpha;
    nctx.drawImage(small, 0, 0, w, h);
  }
  const a = hexToRgb(fg);
  const b = hexToRgb(bg);
  const src = nctx.getImageData(0, 0, w, h);
  const out = ctx.createImageData(w, h);
  for (let i = 0; i < src.data.length; i += 4) {
    const t = src.data[i] / 255;
    out.data[i] = b[0] + (a[0] - b[0]) * t;
    out.data[i + 1] = b[1] + (a[1] - b[1]) * t;
    out.data[i + 2] = b[2] + (a[2] - b[2]) * t;
    out.data[i + 3] = 255;
  }
  ctx.putImageData(out, 0, 0);
}

function hexToRgb(hex: string): [number, number, number] {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  const n = m ? parseInt(m[1], 16) : 0;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function clamp(n: number) {
  return Math.max(0, Math.min(255, n));
}
function clamp01(n: number) {
  return Math.max(0, Math.min(1, n));
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
        break;
      case g:
        h = ((b - r) / d + 2) / 6;
        break;
      default:
        h = ((r - g) / d + 4) / 6;
    }
  }
  return [h, s, l];
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  if (s === 0) {
    const v = Math.round(l * 255);
    return [v, v, v];
  }
  const hue2rgb = (p: number, q: number, t: number) => {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return [
    Math.round(hue2rgb(p, q, h + 1 / 3) * 255),
    Math.round(hue2rgb(p, q, h) * 255),
    Math.round(hue2rgb(p, q, h - 1 / 3) * 255),
  ];
}
