'use client';

import {
  useEffect,
  useId,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import FlairButton from '@/components/FlairButton';
import {
  blobToFile,
  centeredSquareCrop,
  clampCrop,
  encodeCroppedJpeg,
  formatBytes,
  loadImageFromFile,
  type CropRect,
} from '@/lib/image-save-for-web';

const OUTPUT_PRESETS = [256, 512, 768, 1024] as const;
const MAX_BYTES = 2 * 1024 * 1024;

type Props = {
  file: File;
  onCancel: () => void;
  onConfirm: (file: File) => void | Promise<void>;
};

type Fit = { left: number; top: number; width: number; height: number };

function containFit(
  stageW: number,
  stageH: number,
  imgW: number,
  imgH: number,
): Fit {
  const scale = Math.min(stageW / imgW, stageH / imgH);
  const width = imgW * scale;
  const height = imgH * scale;
  return {
    width,
    height,
    left: (stageW - width) / 2,
    top: (stageH - height) / 2,
  };
}

export default function ImageSaveForWebModal({
  file,
  onCancel,
  onConfirm,
}: Props) {
  const titleId = useId();
  const stageRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    crop: CropRect;
    fit: Fit;
  } | null>(null);

  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [crop, setCrop] = useState<CropRect | null>(null);
  const [fit, setFit] = useState<Fit | null>(null);
  const [outputSize, setOutputSize] = useState(512);
  const [qualityPct, setQualityPct] = useState(75);
  const [name, setName] = useState(() =>
    file.name.replace(/\.[^.]+$/, '') || 'photo',
  );
  const [estimateBytes, setEstimateBytes] = useState<number | null>(null);
  const [estimating, setEstimating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const url = URL.createObjectURL(file);
    setObjectUrl(url);

    void loadImageFromFile(file)
      .then((image) => {
        if (cancelled) return;
        setImg(image);
        setCrop(centeredSquareCrop(image));
        const shortest = Math.min(image.naturalWidth, image.naturalHeight);
        const next =
          [...OUTPUT_PRESETS].reverse().find((n) => n <= shortest) ??
          Math.min(512, shortest);
        setOutputSize(next);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Could not open image.');
        }
      });

    return () => {
      cancelled = true;
      URL.revokeObjectURL(url);
    };
  }, [file]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || !img) return;

    const measure = () => {
      const r = stage.getBoundingClientRect();
      setFit(containFit(r.width, r.height, img.naturalWidth, img.naturalHeight));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(stage);
    return () => ro.disconnect();
  }, [img]);

  useEffect(() => {
    if (!img || !crop) return;
    let cancelled = false;
    const t = window.setTimeout(() => {
      setEstimating(true);
      void encodeCroppedJpeg(img, {
        crop,
        outputSize,
        quality: qualityPct / 100,
      })
        .then((blob) => {
          if (!cancelled) setEstimateBytes(blob.size);
        })
        .catch(() => {
          if (!cancelled) setEstimateBytes(null);
        })
        .finally(() => {
          if (!cancelled) setEstimating(false);
        });
    }, 120);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, [img, crop, outputSize, qualityPct]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCancel, saving]);

  const overLimit = estimateBytes != null && estimateBytes > MAX_BYTES;

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!img || !crop || !fit || e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      crop,
      fit,
    };
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId || !img) return;
    const dx = (e.clientX - drag.startX) / drag.fit.width;
    const dy = (e.clientY - drag.startY) / drag.fit.height;
    setCrop(
      clampCrop(img, {
        ...drag.crop,
        x: drag.crop.x - dx,
        y: drag.crop.y - dy,
      }),
    );
  };

  const endDrag = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (dragRef.current?.pointerId === e.pointerId) dragRef.current = null;
  };

  const zoomCrop = (delta: number) => {
    if (!img || !crop) return;
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    const sidePx = crop.size * w;
    const nextSide = Math.min(
      Math.min(w, h),
      Math.max(64, sidePx * (1 + delta)),
    );
    const cx = crop.x * w + sidePx / 2;
    const cy = crop.y * h + sidePx / 2;
    setCrop(
      clampCrop(img, {
        size: nextSide / w,
        x: (cx - nextSide / 2) / w,
        y: (cy - nextSide / 2) / h,
      }),
    );
  };

  const handleSave = async () => {
    if (!img || !crop || overLimit) return;
    setSaving(true);
    setError(null);
    try {
      const blob = await encodeCroppedJpeg(img, {
        crop,
        outputSize,
        quality: qualityPct / 100,
      });
      if (blob.size > MAX_BYTES) {
        setError('Still over 2 MB — lower quality or size.');
        setEstimateBytes(blob.size);
        return;
      }
      await onConfirm(blobToFile(blob, name));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save image.');
    } finally {
      setSaving(false);
    }
  };

  const cropBox =
    img && crop && fit
      ? {
          left: fit.left + crop.x * fit.width,
          top: fit.top + crop.y * fit.height,
          width: crop.size * fit.width,
          height: (crop.size * img.naturalWidth * fit.height) / img.naturalHeight,
        }
      : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !saving) onCancel();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="flex max-h-[min(92vh,720px)] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border bg-elev shadow-xl sm:flex-row"
      >
        <div className="relative min-h-[240px] flex-1 bg-[#0a0a0a] sm:min-h-[420px]">
          <div
            ref={stageRef}
            className="absolute inset-0 cursor-grab touch-none active:cursor-grabbing"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
          >
            {objectUrl && fit ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={objectUrl}
                alt=""
                draggable={false}
                className="absolute select-none"
                style={{
                  left: fit.left,
                  top: fit.top,
                  width: fit.width,
                  height: fit.height,
                }}
              />
            ) : null}
            {cropBox ? (
              <div
                className="pointer-events-none absolute box-border border-2 border-white shadow-[0_0_0_9999px_rgba(0,0,0,0.45)]"
                style={{
                  left: cropBox.left,
                  top: cropBox.top,
                  width: cropBox.width,
                  height: cropBox.height,
                }}
              />
            ) : null}
          </div>
          <div className="pointer-events-none absolute bottom-3 left-3 flex gap-2 font-mono text-2xs text-white">
            <span className="rounded bg-black/70 px-2 py-1">1:1 crop</span>
            {estimateBytes != null ? (
              <span className="rounded bg-black/70 px-2 py-1">
                {estimating ? '…' : formatBytes(estimateBytes)}
                {estimateBytes >= 1024 ? ` · ${estimateBytes.toLocaleString()} B` : ''}
              </span>
            ) : null}
          </div>
        </div>

        <div className="flex w-full shrink-0 flex-col gap-4 overflow-y-auto border-t p-5 sm:w-72 sm:border-t-0 sm:border-l">
          <div className="flex items-start justify-between gap-3">
            <h2
              id={titleId}
              className="font-display text-lg font-bold tracking-tight"
            >
              Save for web
            </h2>
            <button
              type="button"
              className="text-muted hover:text-body"
              aria-label="Close"
              disabled={saving}
              onClick={onCancel}
            >
              ✕
            </button>
          </div>

          <label className="block">
            <span className="text-xs font-medium text-muted">Name</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1.5 w-full rounded-xl border bg-surface px-3 py-2 text-sm outline-none focus:border-brand-500"
            />
          </label>

          <div>
            <span className="text-xs font-medium text-muted">Format</span>
            <p className="mt-1.5 rounded-xl border bg-surface px-3 py-2 text-sm">
              JPG
            </p>
          </div>

          <div>
            <span className="text-xs font-medium text-muted">Size (px)</span>
            <div className="mt-1.5 flex flex-wrap gap-2">
              {OUTPUT_PRESETS.map((n) => {
                const tooBig =
                  !!img && n > Math.min(img.naturalWidth, img.naturalHeight);
                return (
                  <button
                    key={n}
                    type="button"
                    disabled={tooBig}
                    onClick={() => setOutputSize(n)}
                    className={`rounded-lg border px-2.5 py-1.5 font-mono text-2xs ${
                      outputSize === n
                        ? 'border-brand-500 bg-brand-500/10 text-body'
                        : 'bg-surface text-muted hover:text-body disabled:opacity-40'
                    }`}
                  >
                    {n}×{n}
                  </button>
                );
              })}
            </div>
          </div>

          <label className="block">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-muted">Quality</span>
              <span className="font-mono text-2xs text-muted">{qualityPct}%</span>
            </div>
            <input
              type="range"
              min={40}
              max={95}
              step={1}
              value={qualityPct}
              onChange={(e) => setQualityPct(Number(e.target.value))}
              className="mt-2 w-full accent-[var(--brand-500)]"
            />
          </label>

          <div>
            <span className="text-xs font-medium text-muted">Crop zoom</span>
            <div className="mt-1.5 flex gap-2">
              <button
                type="button"
                className="flex-1 rounded-lg border bg-surface px-2 py-1.5 text-sm"
                onClick={() => zoomCrop(0.12)}
                aria-label="Zoom out crop"
              >
                −
              </button>
              <button
                type="button"
                className="flex-1 rounded-lg border bg-surface px-2 py-1.5 text-sm"
                onClick={() => zoomCrop(-0.12)}
                aria-label="Zoom in crop"
              >
                +
              </button>
            </div>
            <p className="mt-1.5 text-2xs text-muted">
              Drag to frame. Square crop keeps the avatar sharp and small.
            </p>
          </div>

          {overLimit ? (
            <p className="text-xs text-red-500" role="status">
              Over 2&nbsp;MB — drop quality or size before upload.
            </p>
          ) : null}
          {error ? (
            <p className="text-xs text-red-500" role="alert">
              {error}
            </p>
          ) : null}

          <div className="mt-auto flex gap-2 pt-2">
            <FlairButton
              type="button"
              variant="primary"
              className="flex-1 px-4! py-2.5! text-sm!"
              disabled={saving || !img || !crop || overLimit}
              onClick={() => void handleSave()}
            >
              {saving ? 'Uploading…' : 'Save & upload'}
            </FlairButton>
            <FlairButton
              type="button"
              variant="stroke"
              className="px-3! py-2.5! text-sm!"
              disabled={saving}
              onClick={onCancel}
            >
              Cancel
            </FlairButton>
          </div>
        </div>
      </div>
    </div>
  );
}
