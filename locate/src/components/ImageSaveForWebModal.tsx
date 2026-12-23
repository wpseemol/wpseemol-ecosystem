'use client';

import {
  useEffect,
  useId,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { createPortal } from 'react-dom';
import { FlairButton } from '@/components/flair-button';
import {
  blobToFile,
  centeredAspectCrop,
  clampCrop,
  encodeCroppedJpeg,
  encodeWithinBudget,
  formatBytes,
  loadImageFromFile,
  resizeCropToAspect,
  type CropRect,
} from '@/lib/image-save-for-web';
import {
  PROFILE_UPLOAD,
  validateProfileSourceFile,
} from '@/lib/validate-profile';

export type ImageSavePreset = {
  title: string;
  /** Fixed crop shape, width / height. */
  aspect: number;
  aspectLabel: string;
  /** Must match the backend upload kind limit. */
  maxBytes: number;
  /** Output width bounds; height follows the aspect. */
  minEdge: number;
  maxEdge: number;
  defaultWidth: number;
  defaultQuality: number;
  /** Hide size / quality controls behind an "Adjust" button. */
  simple?: boolean;
  confirmLabel?: string;
};

/** Profile photo: square, ~100 KB (backend user-images). */
export const PROFILE_IMAGE_PRESET: ImageSavePreset = {
  title: 'Save for web',
  aspect: 1,
  aspectLabel: '1:1',
  maxBytes: PROFILE_UPLOAD.maxBytes,
  minEdge: 64,
  maxEdge: 512,
  defaultWidth: 384,
  defaultQuality: 75,
};

export type SavedImageMeta = { width: number; height: number; bytes: number };

type Props = {
  file: File;
  preset?: ImageSavePreset;
  /** e.g. "Photo 2 of 4" when cropping several in a row. */
  subtitle?: string;
  onCancel: () => void;
  onConfirm: (file: File, meta: SavedImageMeta) => void | Promise<void>;
};

type Fit = { left: number; top: number; width: number; height: number };

type DragMode =
  | {
      kind: 'move';
      pointerId: number;
      startX: number;
      startY: number;
      crop: CropRect;
      fit: Fit;
    }
  | {
      kind: 'resize';
      pointerId: number;
      corner: 'nw' | 'ne' | 'sw' | 'se';
      startX: number;
      startY: number;
      crop: CropRect;
      fit: Fit;
    };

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

function clampInt(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, Math.round(n)));
}

export default function ImageSaveForWebModal({
  file,
  preset = PROFILE_IMAGE_PRESET,
  subtitle,
  onCancel,
  onConfirm,
}: Props) {
  const {
    aspect: ASPECT,
    maxBytes: MAX_BYTES,
    minEdge: MIN_EDGE,
    maxEdge: MAX_EDGE,
  } = preset;
  const heightFor = (w: number) => Math.round(w / ASPECT);
  const titleId = useId();
  const [showAdjust, setShowAdjust] = useState(!preset.simple);
  const stageRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<DragMode | null>(null);
  const previewUrlRef = useRef<string | null>(null);

  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [crop, setCrop] = useState<CropRect | null>(null);
  const [fit, setFit] = useState<Fit | null>(null);
  const [outW, setOutW] = useState(preset.defaultWidth);
  const [outH, setOutH] = useState(() =>
    Math.round(preset.defaultWidth / preset.aspect),
  );
  const [qualityPct, setQualityPct] = useState(preset.defaultQuality);
  const [name, setName] = useState(() =>
    file.name.replace(/\.[^.]+$/, '') || 'photo',
  );
  const [estimateBytes, setEstimateBytes] = useState<number | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [estimating, setEstimating] = useState(false);
  const [mode, setMode] = useState<'crop' | 'preview'>('crop');
  const [saving, setSaving] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const sourceErr = validateProfileSourceFile(file);
    if (sourceErr) {
      setError(sourceErr);
      return;
    }

    const url = URL.createObjectURL(file);
    setObjectUrl(url);
    setError(null);

    void loadImageFromFile(file)
      .then((image) => {
        if (cancelled) return;
        if (image.naturalWidth < 32 || image.naturalHeight < 32) {
          setError('Image is too small (min 32×32).');
          return;
        }
        setImg(image);
        const initial = centeredAspectCrop(image, ASPECT);
        setCrop(initial);
        const cropPx = initial.w * image.naturalWidth;
        const edge = clampInt(
          Math.min(preset.defaultWidth, cropPx),
          MIN_EDGE,
          MAX_EDGE,
        );
        setOutW(edge);
        setOutH(Math.round(edge / ASPECT));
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
  }, [file, ASPECT, MIN_EDGE, MAX_EDGE, preset.defaultWidth]);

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
        outputWidth: outW,
        outputHeight: outH,
        quality: qualityPct / 100,
      })
        .then((blob) => {
          if (cancelled) return;
          setEstimateBytes(blob.size);
          const next = URL.createObjectURL(blob);
          if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
          previewUrlRef.current = next;
          setPreviewUrl(next);
        })
        .catch(() => {
          if (!cancelled) setEstimateBytes(null);
        })
        .finally(() => {
          if (!cancelled) setEstimating(false);
        });
    }, 100);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, [img, crop, outW, outH, qualityPct]);

  useEffect(() => {
    return () => {
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    };
  }, []);

  /** Portal above footer stacking + lock page scroll (Lenis + body). */
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    const prevPadding = document.body.style.paddingRight;
    const scrollbar = window.innerWidth - document.documentElement.clientWidth;
    document.body.style.overflow = 'hidden';
    if (scrollbar > 0) {
      document.body.style.paddingRight = `${scrollbar}px`;
    }

    return () => {
      document.body.style.overflow = prevOverflow;
      document.body.style.paddingRight = prevPadding;
    };
  }, []);

  useEffect(() => {
    // Capture + stop so a sheet underneath doesn't close on the same Escape.
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopImmediatePropagation();
      if (!saving) onCancel();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onCancel, saving]);

  useEffect(() => {
    setMounted(true);
  }, []);

  const overLimit = estimateBytes != null && estimateBytes > MAX_BYTES;

  const setSizeLinked = (rawWidth: number) => {
    const edge = clampInt(rawWidth, MIN_EDGE, MAX_EDGE);
    setOutW(edge);
    setOutH(heightFor(edge));
  };

  const onMoveDown = (e: ReactPointerEvent) => {
    if (!img || !crop || !fit || e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragRef.current = {
      kind: 'move',
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      crop,
      fit,
    };
  };

  const onResizeDown =
    (corner: 'nw' | 'ne' | 'sw' | 'se') => (e: ReactPointerEvent) => {
      if (!img || !crop || !fit || e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      dragRef.current = {
        kind: 'resize',
        corner,
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        crop,
        fit,
      };
    };

  const onPointerMove = (e: ReactPointerEvent) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId || !img) return;

    if (drag.kind === 'move') {
      const dx = (e.clientX - drag.startX) / drag.fit.width;
      const dy = (e.clientY - drag.startY) / drag.fit.height;
      setCrop(
        clampCrop(img, {
          ...drag.crop,
          x: drag.crop.x + dx,
          y: drag.crop.y + dy,
        }),
      );
      return;
    }

    const dx = (e.clientX - drag.startX) / drag.fit.width;
    const dy = (e.clientY - drag.startY) / drag.fit.height;
    const c = drag.crop;
    const iw = img.naturalWidth;
    const ih = img.naturalHeight;

    let delta = 0;
    if (drag.corner === 'se') delta = (dx * iw + dy * ih) / 2;
    if (drag.corner === 'nw') delta = (-dx * iw - dy * ih) / 2;
    if (drag.corner === 'ne') delta = (dx * iw - dy * ih) / 2;
    if (drag.corner === 'sw') delta = (-dx * iw + dy * ih) / 2;

    const side0 = c.w * iw;
    const side = Math.max(16, side0 + delta);
    const w = side / iw;
    const h = side / ASPECT / ih;

    let x = c.x;
    let y = c.y;
    if (drag.corner.includes('w')) x = c.x + c.w - w;
    if (drag.corner.includes('n')) y = c.y + c.h - h;

    setCrop(clampCrop(img, { x, y, w, h }));
  };

  const endDrag = (e: ReactPointerEvent) => {
    if (dragRef.current?.pointerId === e.pointerId) dragRef.current = null;
  };

  const zoomCrop = (delta: number) => {
    if (!img || !crop) return;
    setCrop(resizeCropToAspect(img, crop, ASPECT, 1 + delta));
  };

  const handleSave = async () => {
    if (!img || !crop) return;
    const nameTrim = name.trim();
    if (!nameTrim) {
      setError('Name is required.');
      return;
    }
    if (nameTrim.length > 80) {
      setError('Name must be at most 80 characters.');
      return;
    }
    if (outW < MIN_EDGE || outW > MAX_EDGE) {
      setError(`Width must be between ${MIN_EDGE} and ${MAX_EDGE} px.`);
      return;
    }
    if (qualityPct < 10 || qualityPct > 95) {
      setError('Quality must be between 10% and 95%.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const fitted = await encodeWithinBudget(img, {
        crop,
        outputWidth: outW,
        outputHeight: outH,
        quality: qualityPct / 100,
        maxBytes: MAX_BYTES,
      });
      setOutW(fitted.outputWidth);
      setOutH(fitted.outputHeight);
      setQualityPct(Math.round(fitted.quality * 100));
      setEstimateBytes(fitted.blob.size);

      const outFile = blobToFile(fitted.blob, nameTrim);
      if (outFile.size > MAX_BYTES) {
        setError(
          `Still over ${formatBytes(MAX_BYTES)} — tighten the crop or lower quality.`,
        );
        return;
      }
      await onConfirm(outFile, {
        width: fitted.outputWidth,
        height: fitted.outputHeight,
        bytes: outFile.size,
      });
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
          width: crop.w * fit.width,
          height: crop.h * fit.height,
        }
      : null;

  const modal = (
    <div
      className="fixed inset-0 z-[1300] flex items-center justify-center overflow-y-auto overscroll-contain bg-black/60 p-4 backdrop-blur-sm"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !saving) onCancel();
      }}
      onWheel={(e) => e.stopPropagation()}
      onTouchMove={(e) => {
        if (e.target === e.currentTarget) e.preventDefault();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="my-auto flex max-h-[min(94vh,760px)] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border bg-elev shadow-xl lg:flex-row"
      >
        <div className="relative min-h-[260px] flex-1 bg-[#0a0a0a] lg:min-h-[480px]">
          <div
            ref={stageRef}
            className={`absolute inset-0 touch-none ${
              mode === 'preview' ? 'invisible' : ''
            }`}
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

            {cropBox && mode === 'crop' ? (
              <>
                <div
                  className="absolute cursor-move border-2 border-white shadow-[0_0_0_9999px_rgba(0,0,0,0.55)]"
                  style={{
                    left: cropBox.left,
                    top: cropBox.top,
                    width: cropBox.width,
                    height: cropBox.height,
                  }}
                  onPointerDown={onMoveDown}
                />
                {(
                  [
                    ['nw', cropBox.left, cropBox.top, 'cursor-nwse-resize'],
                    [
                      'ne',
                      cropBox.left + cropBox.width,
                      cropBox.top,
                      'cursor-nesw-resize',
                    ],
                    [
                      'sw',
                      cropBox.left,
                      cropBox.top + cropBox.height,
                      'cursor-nesw-resize',
                    ],
                    [
                      'se',
                      cropBox.left + cropBox.width,
                      cropBox.top + cropBox.height,
                      'cursor-nwse-resize',
                    ],
                  ] as const
                ).map(([corner, x, y, cursor]) => (
                  <button
                    key={corner}
                    type="button"
                    aria-label={`Resize crop ${corner}`}
                    className={`absolute z-10 h-3.5 w-3.5 rounded-sm border-2 border-white bg-brand-500 shadow ${cursor}`}
                    style={{
                      left: x,
                      top: y,
                      transform: 'translate(-50%, -50%)',
                    }}
                    onPointerDown={onResizeDown(corner)}
                    onPointerMove={onPointerMove}
                    onPointerUp={endDrag}
                    onPointerCancel={endDrag}
                  />
                ))}
              </>
            ) : null}
          </div>

          {mode === 'preview' ? (
            <div className="absolute inset-0 flex items-center justify-center bg-[#0a0a0a] p-6">
              {previewUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={previewUrl}
                  alt="Compressed JPEG preview"
                  className="max-h-full max-w-full object-contain shadow-lg"
                />
              ) : (
                <p className="font-mono text-2xs text-white/50">
                  {estimating ? 'Encoding…' : 'Preview'}
                </p>
              )}
            </div>
          ) : null}

          <div className="pointer-events-none absolute bottom-3 left-3 flex flex-wrap gap-2 font-mono text-2xs text-white">
            <span className="rounded bg-black/75 px-2 py-1">
              {mode === 'preview' ? 'JPG preview' : `${preset.aspectLabel} crop`} ·{' '}
              {outW}×{outH}
            </span>
            {estimateBytes != null ? (
              <span className="rounded bg-black/75 px-2 py-1">
                {estimating ? '…' : formatBytes(estimateBytes)}
                {estimateBytes >= 1024
                  ? ` · ${estimateBytes.toLocaleString()} B`
                  : ''}
              </span>
            ) : null}
            <span className="rounded bg-black/75 px-2 py-1">Q {qualityPct}%</span>
          </div>
        </div>

        <div className="flex w-full shrink-0 flex-col gap-3.5 overflow-y-auto border-t p-5 lg:w-80 lg:border-t-0 lg:border-l">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2
                id={titleId}
                className="font-display text-lg font-bold tracking-tight"
              >
                {preset.title}
              </h2>
              {subtitle ? (
                <p className="mt-0.5 text-xs text-muted">{subtitle}</p>
              ) : null}
            </div>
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

          {preset.simple ? (
            <div className="rounded-xl border bg-surface px-3 py-2.5 text-xs text-muted">
              <p>
                Drag the box to choose what shows. It is saved as a{' '}
                {preset.aspectLabel} JPG under {formatBytes(MAX_BYTES)} —
                compressed for you.
              </p>
              <button
                type="button"
                className="mt-1.5 font-medium text-brand-ink underline-offset-2 hover:underline"
                onClick={() => setShowAdjust((v) => !v)}
                aria-expanded={showAdjust}
              >
                {showAdjust ? 'Hide size & quality' : 'Adjust size & quality'}
              </button>
            </div>
          ) : null}

          {showAdjust ? (
          <>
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
            <span className="text-xs font-medium text-muted">
              Width &amp; height ({preset.aspectLabel})
            </span>
            <div className="mt-1.5 flex items-center gap-2">
              <label className="min-w-0 flex-1">
                <span className="sr-only">Width</span>
                <input
                  type="number"
                  min={MIN_EDGE}
                  max={MAX_EDGE}
                  value={outW}
                  onChange={(e) =>
                    setSizeLinked(Number(e.target.value) || MIN_EDGE)
                  }
                  className="w-full rounded-xl border bg-surface px-3 py-2 font-mono text-sm outline-none focus:border-brand-500"
                />
              </label>
              <span className="text-muted" aria-hidden>
                ×
              </span>
              <label className="min-w-0 flex-1">
                <span className="sr-only">Height</span>
                <input
                  type="number"
                  min={heightFor(MIN_EDGE)}
                  max={heightFor(MAX_EDGE)}
                  value={outH}
                  onChange={(e) =>
                    setSizeLinked(
                      (Number(e.target.value) || heightFor(MIN_EDGE)) * ASPECT,
                    )
                  }
                  className="w-full rounded-xl border bg-surface px-3 py-2 font-mono text-sm outline-none focus:border-brand-500"
                />
              </label>
              <span className="text-xs text-muted">px</span>
            </div>
          </div>

          <label className="block">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-muted">Quality</span>
              <span className="font-mono text-2xs text-muted">{qualityPct}%</span>
            </div>
            <input
              type="range"
              min={10}
              max={95}
              step={1}
              value={qualityPct}
              onChange={(e) => {
                setQualityPct(Number(e.target.value));
                setMode('preview');
              }}
              className="mt-2 w-full accent-[var(--brand-500)]"
            />
            <p className="mt-1 text-2xs text-muted">
              Drag down to shrink file size. Opens quality preview so you can
              see compression.
            </p>
          </label>

          <div className="flex gap-2">
            <button
              type="button"
              className={`flex-1 rounded-xl border px-3 py-2 text-sm ${
                mode === 'crop'
                  ? 'border-brand-500 bg-brand-500/10'
                  : 'bg-surface text-muted'
              }`}
              onClick={() => setMode('crop')}
            >
              Crop
            </button>
            <button
              type="button"
              className={`flex-1 rounded-xl border px-3 py-2 text-sm ${
                mode === 'preview'
                  ? 'border-brand-500 bg-brand-500/10'
                  : 'bg-surface text-muted'
              }`}
              onClick={() => setMode('preview')}
            >
              Quality preview
            </button>
          </div>
          </>
          ) : null}

          {mode === 'crop' ? (
            <div>
              <span className="text-xs font-medium text-muted">Crop zoom</span>
              <div className="mt-1.5 flex gap-2">
                <button
                  type="button"
                  className="flex-1 rounded-lg border bg-surface px-2 py-1.5 text-sm"
                  onClick={() => zoomCrop(0.1)}
                  aria-label="Larger crop area"
                >
                  −
                </button>
                <button
                  type="button"
                  className="flex-1 rounded-lg border bg-surface px-2 py-1.5 text-sm"
                  onClick={() => zoomCrop(-0.1)}
                  aria-label="Tighter crop"
                >
                  +
                </button>
              </div>
              <p className="mt-1.5 text-2xs text-muted">
                Drag the white box to move. Drag blue corners to resize the
                crop.
              </p>
            </div>
          ) : (
            <p className="text-2xs text-muted">
              Real JPG output at {qualityPct}% — move the slider to compare
              quality vs file size.
            </p>
          )}

          {overLimit ? (
            <p className="text-xs text-red-500" role="status">
              {preset.simple
                ? `Over ${formatBytes(MAX_BYTES)} at this quality — it will be compressed further when you save.`
                : `Over ${formatBytes(MAX_BYTES)} — drop quality or size before upload.`}
            </p>
          ) : null}
          {error ? (
            <p className="text-xs text-red-500" role="alert">
              {error}
            </p>
          ) : null}

          <div className="mt-auto flex gap-2 pt-1">
            <FlairButton
              type="button"
              variant="primary"
              className="flex-1 px-4! py-2.5! text-sm!"
              disabled={saving || !img || !crop}
              onClick={() => void handleSave()}
            >
              {saving ? 'Saving…' : preset.confirmLabel ?? 'Save & upload'}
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

  if (!mounted) return null;
  return createPortal(modal, document.body);
}
