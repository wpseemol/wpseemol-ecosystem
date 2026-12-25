/** Client-side crop → resize → JPEG encode for smaller uploads. */

export type CropRect = {
  /** Left edge as fraction of image width (0–1). */
  x: number;
  /** Top edge as fraction of image height (0–1). */
  y: number;
  /** Width as fraction of image width (0–1). */
  w: number;
  /** Height as fraction of image height (0–1). */
  h: number;
};

export type EncodeOptions = {
  outputWidth: number;
  outputHeight: number;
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

/** Largest centered crop with the given aspect (width / height). */
export function centeredAspectCrop(
  img: HTMLImageElement,
  aspect: number,
): CropRect {
  const iw = img.naturalWidth;
  const ih = img.naturalHeight;
  const imageAspect = iw / ih;

  let cropW: number;
  let cropH: number;
  if (imageAspect > aspect) {
    cropH = ih;
    cropW = cropH * aspect;
  } else {
    cropW = iw;
    cropH = cropW / aspect;
  }

  return {
    x: (iw - cropW) / 2 / iw,
    y: (ih - cropH) / 2 / ih,
    w: cropW / iw,
    h: cropH / ih,
  };
}

export function clampCrop(img: HTMLImageElement, crop: CropRect): CropRect {
  const iw = img.naturalWidth;
  const ih = img.naturalHeight;
  const minW = 16 / iw;
  const minH = 16 / ih;
  const w = Math.min(1, Math.max(minW, crop.w));
  const h = Math.min(1, Math.max(minH, crop.h));
  const x = Math.min(Math.max(0, crop.x), Math.max(0, 1 - w));
  const y = Math.min(Math.max(0, crop.y), Math.max(0, 1 - h));
  return { x, y, w, h };
}

/** Keep aspect while resizing crop around its center. */
export function resizeCropToAspect(
  img: HTMLImageElement,
  crop: CropRect,
  aspect: number,
  scale: number,
): CropRect {
  const iw = img.naturalWidth;
  const ih = img.naturalHeight;
  const cx = (crop.x + crop.w / 2) * iw;
  const cy = (crop.y + crop.h / 2) * ih;
  let nextW = crop.w * iw * scale;
  let nextH = nextW / aspect;

  const maxW = iw;
  const maxH = ih;
  if (nextW > maxW) {
    nextW = maxW;
    nextH = nextW / aspect;
  }
  if (nextH > maxH) {
    nextH = maxH;
    nextW = nextH * aspect;
  }
  nextW = Math.max(16, nextW);
  nextH = Math.max(16, nextH);

  return clampCrop(img, {
    x: (cx - nextW / 2) / iw,
    y: (cy - nextH / 2) / ih,
    w: nextW / iw,
    h: nextH / ih,
  });
}

/**
 * Real output size for a crop: never upscales past the crop's source pixels,
 * and the height always follows the crop's own aspect.
 */
export function outputSizeFor(
  img: HTMLImageElement,
  crop: CropRect,
  outputWidth: number,
): { width: number; height: number } {
  const c = clampCrop(img, crop);
  const sw = c.w * img.naturalWidth;
  const sh = c.h * img.naturalHeight;
  const width = Math.max(32, Math.min(Math.round(outputWidth), Math.round(sw)));
  return { width, height: Math.max(32, Math.round((width * sh) / sw)) };
}

export function encodeCroppedJpeg(
  img: HTMLImageElement,
  opts: EncodeOptions,
): Promise<Blob> {
  const crop = clampCrop(img, opts.crop);
  const sx = crop.x * img.naturalWidth;
  const sy = crop.y * img.naturalHeight;
  const sw = crop.w * img.naturalWidth;
  const sh = crop.h * img.naturalHeight;

  const { width: outW, height: outH } = outputSizeFor(
    img,
    crop,
    opts.outputWidth,
  );

  const canvas = document.createElement("canvas");
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext("2d");
  if (!ctx) return Promise.reject(new Error("Canvas unavailable."));

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, outW, outH);
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, outW, outH);

  const q = Math.min(1, Math.max(0.05, opts.quality));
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

/**
 * Encode under a byte budget by stepping quality, then size.
 * Profile avatars target ~100 KB, place photos ~500 KB. Keeps the aspect ratio.
 */
export async function encodeWithinBudget(
  img: HTMLImageElement,
  opts: EncodeOptions & { maxBytes: number },
): Promise<{ blob: Blob; quality: number; outputWidth: number; outputHeight: number }> {
  let { width, height } = outputSizeFor(img, opts.crop, opts.outputWidth);
  let quality = opts.quality;

  for (let round = 0; round < 8; round++) {
    const blob = await encodeCroppedJpeg(img, {
      crop: opts.crop,
      outputWidth: width,
      outputHeight: height,
      quality,
    });
    if (blob.size <= opts.maxBytes) {
      return { blob, quality, outputWidth: width, outputHeight: height };
    }
    if (quality > 0.45) {
      quality = Math.max(0.4, quality - 0.12);
      continue;
    }
    if (width > 256) {
      ({ width, height } = outputSizeFor(
        img,
        opts.crop,
        Math.max(256, Math.round(width * 0.85)),
      ));
      quality = Math.min(quality + 0.08, 0.72);
      continue;
    }
    return { blob, quality, outputWidth: width, outputHeight: height };
  }

  const blob = await encodeCroppedJpeg(img, {
    crop: opts.crop,
    outputWidth: width,
    outputHeight: height,
    quality,
  });
  return { blob, quality, outputWidth: width, outputHeight: height };
}

export function blobToFile(blob: Blob, name: string): File {
  const base = name.replace(/\.[^.]+$/, "") || "photo";
  return new File([blob], `${base}.jpg`, { type: "image/jpeg" });
}
