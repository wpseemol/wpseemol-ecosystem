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
  centeredAspectCrop,
  clampCrop,
  encodeCroppedJpeg,
  formatBytes,
  loadImageFromFile,
  resizeCropToAspect,
  type CropRect,
} from '@/lib/image-save-for-web';

const MAX_BYTES = 2 * 1024 * 1024;
const MIN_EDGE = 64;
const MAX_EDGE = 2048;
/** Profile photo stays square. */
const ASPECT = 1;

type Props = {
  file: File;
  onCancel: () => void;
  onConfirm: (file: File) => void | Promise<void>;
};

type Fit = { left: number; top: number; width: number; height: number };

type DragMode =
  | { kind: 'move'; pointerId: number; startX: number; startY: number; crop: CropRect; fit: Fit }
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
  onCancel,
  onConfirm,
}: Props) {
  const titleId = useId();
  const stageRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<DragMode | null>(null);

  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [crop, setCrop] = useState<CropRect | null>(null);
  const [fit, setFit] = useState<Fit | null>(null);
  const [outW, setOutW] = useState(512);
  const [outH, setOutH] = useState(512);
  const [ratioLocked, setRatioLocked] = useState(true);
  const [qualityPct, setQualityPct] = useState(75);
  const [name, setName] = useState(() =>
    file.name.replace(/\.[^.]+$/, '') || 'photo',
  );
  const [estimateBytes, setEstimateBytes] = useState<number | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [estimating, setEstimating] = useState(false);
  const [showCompressed, setShowCompressed] = useState(true);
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
        setCrop(centeredAspectCrop(image, ASPECT));
        const shortest = Math.min(image.naturalWidth, image.naturalHeight);
        const edge = clampInt(Math.min(1024, shortest), MIN_EDGE, MAX_EDGE);
        setOutW(edge);
        setOutH(edge);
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
    let nextPreview: string | null = null;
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
          nextPreview = URL.createObjectURL(blob);
          setPreviewUrl((prev) => {
            if (prev) URL.revokeObjectURL(prev);
            return nextPreview;
          });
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
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCancel, saving]);

  const overLimit = estimateBytes != null && estimateBytes > MAX_BYTES;

  const setWidthLinked = (raw: number) => {
    const w = clampInt(raw, MIN_EDGE, MAX_EDGE);
    setOutW(w);
    if (ratioLocked) setOutH(w);
  };

  const setHeightLinked = (raw: number) => {
    const h = clampInt(raw, MIN_EDGE, MAX_EDGE);
    setOutH(h);
    if (ratioLocked) setOutW(h);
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
    let x = c.x;
    let y = c.y;
    let w = c.w;
    let h = c.h;

    if (drag.corner.includes('e')) w = c.w + dx;
    if (drag.corner.includes('w')) {
      w = c.w - dx;
      x = c.x + dx;
    }
    if (drag.corner.includes('s')) h = c.h + dy;
    if (drag.corner.includes('n')) {
      h = c.h - dy;
      y = c.y + dy;
    }

    // Keep 1:1 (or locked aspect) while resizing from corners
    const iw = img.naturalWidth;
    const ih = img.naturalHeight;
    const aspect = ASPECT;
    const sideFromW = w * iw;
    const sideFromH = h * ih * aspect;
    const side = Math.max(16, (Math.abs(sideFromW) + Math.abs(sideFromH)) / 2);
    w = side / iw;
    h = side / (ih * aspect);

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
    if (!img || !crop || overLimit) return;
    setSaving(true);
    setError(null);
    try {
      const blob = await encodeCroppedJpeg(img, {
        crop,
        outputWidth: outW,
        outputHeight: outH,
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
          width: crop.w * fit.width,
          height: crop.h * fit.height,
        }
      : null;

  const handleClass =
    'absolute z-10 h-3.5 w-3.5 rounded-sm border-2 border-white bg-brand-500 shadow';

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
        className="flex max-h-[min(94vh,760px)] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border bg-elev shadow-xl lg:flex-row"
      >
        <div className="relative min-h-[260px] flex-1 bg-[#0a0a0a] lg:min-h-[480px]">
          {/* Crop stage (always for framing) */}
          <div
            ref={stageRef}
            className={`absolute inset-0 touch-none ${showCompressed ? 'opacity-0 pointer-events-none' : ''}`}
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
                    ['nw', '-left-1.5 -top-1.5 cursor-nwse-resize'],
                    ['ne', '-right-1.5 -top-1.5 cursor-nesw-resize'],
                    ['sw', '-left-1.5 -bottom-1.5 cursor-nesw-resize'],
                    ['se', '-right-1.5 -bottom-1.5 cursor-nwse-resize'],
                  ] as const
                ).map(([corner, pos]) => (
                  <button
                    key={corner}
                    type="button"
                    aria-label={`Resize crop ${corner}`}
                    className={`${handleClass} ${pos}`}
                    style={{
                      left: corner.includes('w')
                        ? cropBox.left
                        : cropBox.left + cropBox.width,
                      top: corner.includes('n')
                        ? cropBox.top
                        : cropBox.top + cropBox.height,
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

          {/* Live compressed preview — shows real JPG quality */}
          {showCompressed ? (
            <div className="absolute inset-0 flex items-center justify-center bg-[#0a0a0a] p-6">
              {previewUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={previewUrl}
                  alt="Compressed preview"
                  className="max-h-full max-w-full object-contain shadow-lg"
                  style={{ imageRendering: qualityPct < 55 ? 'auto' : 'auto' }}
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
              {showCompressed ? 'JPG preview' : 'Crop'} · {outW}×{outH}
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
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-muted">
                Width &amp; height
              </span>
              <button
                type="button"
                onClick={() => {
                  setRatioLocked((v) => {
                    const next = !v;
                    if (next) setOutH(outW);
                    return next;
                  });
                }}
                className={`rounded-md border px-2 py-0.5 font-mono text-2xs ${
                  ratioLocked
                    ? 'border-brand-500 bg-brand-500/10 text-body'
                    : 'bg-surface text-muted'
                }`}
                title={ratioLocked ? 'Aspect locked 1:1' : 'Unlock aspect'}
              >
                {ratioLocked ? '1:1 locked' : 'Free'}
              </button>
            </div>
            <div className="mt-1.5 flex items-center gap-2">
              <label className="min-w-0 flex-1">
                <span className="sr-only">Width</span>
                <input
                  type="number"
                  min={MIN_EDGE}
                  max={MAX_EDGE}
                  value={outW}
                  onChange={(e) => setWidthLinked(Number(e.target.value) || MIN_EDGE)}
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
                  min={MIN_EDGE}
                  max={MAX_EDGE}
                  value={outH}
                  onChange={(e) => setHeightLinked(Number(e.target.value) || MIN_EDGE)}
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
                setShowCompressed(true);
              }}
              className="mt-2 w-full accent-[var(--brand-500)]"
            />
            <p className="mt-1 text-2xs text-muted">
              Lower = smaller file. Preview shows real JPG quality.
            </p>
          </label>

          <div className="flex gap-2">
            <button
              type="button"
              className={`flex-1 rounded-xl border px-3 py-2 text-sm ${
                !showCompressed
                  ? 'border-brand-500 bg-brand-500/10'
                  : 'bg-surface text-muted'
              }`}
              onClick={() => setShowCompressed(false)}
            >
              Crop
            </button>
            <button
              type="button"
              className={`flex-1 rounded-xl border px-3 py-2 text-sm ${
                showCompressed
                  ? 'border-brand-500 bg-brand-500/10'
                  : 'bg-surface text-muted'
              }`}
              onClick={() => setShowCompressed(true)}
            >
              Quality preview
            </button>
          </div>

          {!showCompressed ? (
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
                Drag the box to move. Drag corners to resize. Then check Quality
                preview.
              </p>
            </div>
          ) : (
            <p className="text-2xs text-muted">
              This is the file you will upload. Move the quality slider to see
              compression.
            </p>
          )}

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

          <div className="mt-auto flex gap-2 pt-1">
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
