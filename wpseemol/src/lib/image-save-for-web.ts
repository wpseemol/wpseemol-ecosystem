/** Client-side crop → resize → JPEG encode for smaller uploads. */

export type CropRect = {
  /** Left edge as fraction of image width (0–1). */
  x: number;
  /** Top edge as fraction of image height (0–1). */
  y: number;
  /** Square side as fraction of image width. */
  size: number;
};

export type EncodeOptions = {
  outputSize: number;
  /** JPEG quality 0–1 */
  quality: number;
  crop: CropRect;
};

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) {
    const kb = bytes / 1024;
    return kb >= 100 ? `${Math.round(kb)} KB` : `${kb.toFixed(1)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function loadImageFromFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Could not read that image."));
    };
    img.src = url;
  });
}

/** Largest centered square that fits in the image. */
export function centeredSquareCrop(img: HTMLImageElement): CropRect {
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  const side = Math.min(w, h);
  return {
    x: (w - side) / 2 / w,
    y: (h - side) / 2 / h,
    size: side / w,
  };
}

export function clampCrop(img: HTMLImageElement, crop: CropRect): CropRect {
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  const sidePx = Math.min(Math.max(8, crop.size * w), Math.min(w, h));
  const size = sidePx / w;
  const maxX = Math.max(0, 1 - size);
  const maxY = Math.max(0, 1 - sidePx / h);
  return {
    size,
    x: Math.min(Math.max(0, crop.x), maxX),
    y: Math.min(Math.max(0, crop.y), maxY),
  };
}

export function encodeCroppedJpeg(
  img: HTMLImageElement,
  opts: EncodeOptions,
): Promise<Blob> {
  const crop = clampCrop(img, opts.crop);
  const sidePx = crop.size * img.naturalWidth;
  const sx = crop.x * img.naturalWidth;
  const sy = crop.y * img.naturalHeight;
  const out = Math.max(32, Math.min(opts.outputSize, Math.round(sidePx)));

  const canvas = document.createElement("canvas");
  canvas.width = out;
  canvas.height = out;
  const ctx = canvas.getContext("2d");
  if (!ctx) return Promise.reject(new Error("Canvas unavailable."));

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, sx, sy, sidePx, sidePx, 0, 0, out, out);

  const q = Math.min(1, Math.max(0.4, opts.quality));
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) reject(new Error("Encode failed."));
        else resolve(blob);
      },
      "image/jpeg",
      q,
    );
  });
}

export function blobToFile(blob: Blob, name: string): File {
  const base = name.replace(/\.[^.]+$/, "") || "photo";
  return new File([blob], `${base}.jpg`, { type: "image/jpeg" });
}
