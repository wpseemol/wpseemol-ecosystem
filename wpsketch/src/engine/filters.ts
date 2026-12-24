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
