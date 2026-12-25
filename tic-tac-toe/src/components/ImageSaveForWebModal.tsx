"use client";

import {
    useEffect,
    useMemo,
    useRef,
    useState,
    type PointerEvent as ReactPointerEvent,
    type ReactNode,
} from "react";
import { Dialog as DialogPrimitive } from "radix-ui";
import {
    blobToFile,
    centeredAspectCrop,
    clampCrop,
    encodeCroppedJpeg,
    encodeWithinBudget,
    formatBytes,
    loadImageFromFile,
    outputSizeFor,
    type CropRect,
} from "@/lib/image-save-for-web";
import type {
    UploadProgress,
    UploadProgressHandler,
} from "@/lib/upload-with-progress";
import {
    PROFILE_UPLOAD,
    validateProfileSourceFile,
} from "@/lib/validate-profile";

/*
 * Shared crop + compress + upload modal — identical in every app with image
 * uploads (tic-tac-toe is the source).
 */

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
    title: "Profile photo",
    aspect: 1,
    aspectLabel: "1:1",
    maxBytes: PROFILE_UPLOAD.maxBytes,
    minEdge: 64,
    maxEdge: 512,
    defaultWidth: 384,
    defaultQuality: 75,
    confirmLabel: "Save & upload",
};

export type SavedImageMeta = { width: number; height: number; bytes: number };

/** Passed to `onConfirm` — report real upload progress back to the modal. */
export type ImageUploadContext = { onProgress: UploadProgressHandler };

type Props = {
    file: File;
    preset?: ImageSavePreset;
    /** e.g. "Photo 2 of 4" when cropping several in a row. */
    subtitle?: string;
    onCancel: () => void;
    onConfirm: (
        file: File,
        meta: SavedImageMeta,
        ctx: ImageUploadContext,
    ) => void | Promise<void>;
};

type Frame = { left: number; top: number; width: number; height: number };

type Gesture =
    | { kind: "pan"; pointerId: number; x: number; y: number }
    | { kind: "pinch"; dist: number; zoom: number; fx: number; fy: number };

type Phase = "compressing" | "uploading" | "finishing";

const QUALITY_MIN = 10;
const QUALITY_MAX = 95;
const QUALITY_STEP = 5;
const FRAME_PAD = 16;
const ZOOM_STEP = 1.25;

/** The fixed crop frame: largest `aspect` box centered in the stage. */
function frameFor(stageW: number, stageH: number, aspect: number): Frame {
    const maxW = Math.max(40, stageW - FRAME_PAD * 2);
    const maxH = Math.max(40, stageH - FRAME_PAD * 2);
    const width = Math.min(maxW, maxH * aspect);
    const height = width / aspect;
    return {
        width,
        height,
        left: (stageW - width) / 2,
        top: (stageH - height) / 2,
    };
}

/** Deepest zoom that still leaves `minEdge` source px across the frame (no upscaling). */
function maxZoomFor(img: HTMLImageElement, full: CropRect, minEdge: number) {
    const fullPx = full.w * img.naturalWidth;
    return Math.max(1, Math.min(8, fullPx / Math.max(96, minEdge)));
}

/** `crop` at zoom `z` (1 = whole photo fits), keeping frame point (fx, fy) still. */
function zoomedCrop(
    img: HTMLImageElement,
    full: CropRect,
    crop: CropRect,
    z: number,
    fx: number,
    fy: number,
    minEdge: number,
): CropRect {
    const next = Math.min(maxZoomFor(img, full, minEdge), Math.max(1, z));
    const w = full.w / next;
    const h = full.h / next;
    return clampCrop(img, {
        x: crop.x + fx * (crop.w - w),
        y: crop.y + fy * (crop.h - h),
        w,
        h,
    });
}

function clampInt(n: number, min: number, max: number) {
    return Math.min(max, Math.max(min, Math.round(n)));
}

function Icon({ d, size = 16 }: { d: string; size?: number }) {
    return (
        <svg
            viewBox="0 0 24 24"
            width={size}
            height={size}
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden
        >
            <path d={d} />
        </svg>
    );
}

const ICONS = {
    close: "M6 6l12 12M18 6 6 18",
    minus: "M5 12h14",
    plus: "M12 5v14M5 12h14",
    zoomIn: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14Zm9 16-4-4M11 8v6M8 11h6",
    zoomOut: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14Zm9 16-4-4M8 11h6",
    move: "M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3",
    reset: "M4 12a8 8 0 1 0 2.3-5.6M4 4v4h4",
    sliders:
        "M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0M14 4v4M8 10v4M16 16v4",
    chevron: "m6 9 6 6 6-6",
    check: "m5 12 5 5 9-10",
    upload: "M12 16V4m0 0-4 4m4-4 4 4M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3",
};

/** Bordered, clearly clickable control. */
function ControlButton({
    children,
    onClick,
    disabled,
    label,
    active,
    className = "",
}: {
    children: ReactNode;
    onClick: () => void;
    disabled?: boolean;
    label?: string;
    active?: boolean;
    className?: string;
}) {
    return (
        <button
            type="button"
            aria-label={label}
            aria-pressed={active}
            disabled={disabled}
            onClick={onClick}
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45 ${
                active
                    ? "border-brand-500 bg-brand-500/15 text-body"
                    : "border-line bg-surface text-body hover:border-brand-500 hover:bg-brand-500/10"
            } ${className}`}
        >
            {children}
        </button>
    );
}

function SectionLabel({ children }: { children: ReactNode }) {
    return <p className="text-[13px] font-semibold text-body">{children}</p>;
}

function UploadStatus({
    phase,
    progress,
}: {
    phase: Phase;
    progress: UploadProgress | null;
}) {
    const pct =
        phase === "finishing"
            ? 100
            : progress && progress.total > 0
              ? Math.min(
                    100,
                    Math.round((progress.loaded / progress.total) * 100),
                )
              : 0;
    const title =
        phase === "compressing"
            ? "Compressing photo…"
            : phase === "uploading"
              ? `Uploading… ${pct}%`
              : "Finishing up…";
    const detail =
        phase === "uploading" && progress
            ? `${formatBytes(progress.loaded)} of ${formatBytes(progress.total)} sent`
            : phase === "finishing"
              ? "Upload complete — saving on the server"
              : "Making it small and sharp";

    return (
        <div
            className="rounded-xl border border-brand-500/40 bg-brand-500/10 p-3"
            role="status"
            aria-live="polite"
        >
            <div className="flex items-center justify-between gap-2 text-sm font-semibold text-body">
                <span>{title}</span>
                {phase !== "compressing" ? (
                    <span className="font-mono text-xs">{pct}%</span>
                ) : null}
            </div>
            <div
                className="mt-2 h-2 overflow-hidden rounded-full bg-black/25"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={phase === "compressing" ? undefined : pct}
            >
                <div
                    className={`h-full rounded-full bg-brand-500 transition-[width] duration-200 ${
                        phase === "compressing" ? "w-1/3 animate-pulse" : ""
                    }`}
                    style={
                        phase === "compressing"
                            ? undefined
                            : { width: `${pct}%` }
                    }
                />
            </div>
            <p className="mt-1.5 text-xs text-body/80">{detail}</p>
        </div>
    );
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
    const [showAdjust, setShowAdjust] = useState(!preset.simple);
    const stageRef = useRef<HTMLDivElement>(null);
    const gestureRef = useRef<Gesture | null>(null);
    const pointersRef = useRef(new Map<number, { x: number; y: number }>());
    const previewUrlRef = useRef<string | null>(null);

    const sourceError = useMemo(() => validateProfileSourceFile(file), [file]);
    const [img, setImg] = useState<HTMLImageElement | null>(null);
    const [objectUrl, setObjectUrl] = useState<string | null>(null);
    const [crop, setCrop] = useState<CropRect | null>(null);
    const [stageSize, setStageSize] = useState<{ w: number; h: number } | null>(
        null,
    );
    const [outW, setOutW] = useState(preset.defaultWidth);
    const [outH, setOutH] = useState(() =>
        Math.round(preset.defaultWidth / preset.aspect),
    );
    const [qualityPct, setQualityPct] = useState(preset.defaultQuality);
    const [name, setName] = useState(
        () => file.name.replace(/\.[^.]+$/, "") || "photo",
    );
    const [estimateBytes, setEstimateBytes] = useState<number | null>(null);
    const [previewUrl, setPreviewUrl] = useState<string | null>(null);
    const [estimating, setEstimating] = useState(false);
    const [mode, setMode] = useState<"crop" | "preview">("crop");
    const [phase, setPhase] = useState<Phase | null>(null);
    const [upload, setUpload] = useState<UploadProgress | null>(null);
    const [error, setError] = useState<string | null>(null);
    const saving = phase !== null;

    useEffect(() => {
        if (sourceError) return;
        let cancelled = false;
        const url = URL.createObjectURL(file);

        void loadImageFromFile(file)
            .then((image) => {
                if (cancelled) return;
                setObjectUrl(url);
                if (image.naturalWidth < 32 || image.naturalHeight < 32) {
                    setError("Image is too small (min 32×32).");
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
                    setError(
                        err instanceof Error
                            ? err.message
                            : "Could not open image.",
                    );
                }
            });

        return () => {
            cancelled = true;
            URL.revokeObjectURL(url);
        };
    }, [file, sourceError, ASPECT, MIN_EDGE, MAX_EDGE, preset.defaultWidth]);

    useEffect(() => {
        const stage = stageRef.current;
        if (!stage || !img) return;
        const measure = () => {
            const r = stage.getBoundingClientRect();
            setStageSize({ w: r.width, h: r.height });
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
                    if (previewUrlRef.current)
                        URL.revokeObjectURL(previewUrlRef.current);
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
            if (previewUrlRef.current)
                URL.revokeObjectURL(previewUrlRef.current);
        };
    }, []);

    const overLimit = estimateBytes != null && estimateBytes > MAX_BYTES;
    const shownError = sourceError || error;

    const setSizeLinked = (rawWidth: number) => {
        const edge = clampInt(rawWidth, MIN_EDGE, MAX_EDGE);
        setOutW(edge);
        setOutH(heightFor(edge));
    };

    const stepQuality = (delta: number) => {
        setQualityPct((q) => clampInt(q + delta, QUALITY_MIN, QUALITY_MAX));
        setMode("preview");
    };

    const frame = stageSize
        ? frameFor(stageSize.w, stageSize.h, ASPECT)
        : null;
    const fullCrop = useMemo(
        () => (img ? centeredAspectCrop(img, ASPECT) : null),
        [img, ASPECT],
    );
    const maxZoom = img && fullCrop ? maxZoomFor(img, fullCrop, MIN_EDGE) : 1;
    const zoom = crop && fullCrop ? fullCrop.w / crop.w : 1;
    const outSize =
        img && crop
            ? outputSizeFor(img, crop, outW)
            : { width: outW, height: outH };

    const zoomAround = (z: number, fx = 0.5, fy = 0.5) => {
        if (!img || !fullCrop) return;
        setCrop((c) =>
            c ? zoomedCrop(img, fullCrop, c, z, fx, fy, MIN_EDGE) : c,
        );
    };

    const frameFraction = (clientX: number, clientY: number) => {
        const stage = stageRef.current;
        if (!stage || !frame) return { fx: 0.5, fy: 0.5 };
        const r = stage.getBoundingClientRect();
        const clamp01 = (n: number) => Math.min(1, Math.max(0, n));
        return {
            fx: clamp01((clientX - r.left - frame.left) / frame.width),
            fy: clamp01((clientY - r.top - frame.top) / frame.height),
        };
    };

    const startGesture = () => {
        const pts = [...pointersRef.current.entries()];
        if (pts.length >= 2) {
            const [[, a], [, b]] = pts;
            const { fx, fy } = frameFraction((a.x + b.x) / 2, (a.y + b.y) / 2);
            gestureRef.current = {
                kind: "pinch",
                dist: Math.hypot(a.x - b.x, a.y - b.y) || 1,
                zoom,
                fx,
                fy,
            };
        } else if (pts.length === 1) {
            const [[pointerId, p]] = pts;
            gestureRef.current = { kind: "pan", pointerId, x: p.x, y: p.y };
        } else {
            gestureRef.current = null;
        }
    };

    const onPointerDown = (e: ReactPointerEvent) => {
        if (!img || !crop || !frame || saving || mode !== "crop") return;
        if (e.pointerType === "mouse" && e.button !== 0) return;
        e.preventDefault();
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        startGesture();
    };

    const onPointerMove = (e: ReactPointerEvent) => {
        const pointers = pointersRef.current;
        if (!pointers.has(e.pointerId) || !img || !frame) return;
        pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        const g = gestureRef.current;
        if (!g) return;

        if (g.kind === "pan" && g.pointerId === e.pointerId) {
            const dx = e.clientX - g.x;
            const dy = e.clientY - g.y;
            g.x = e.clientX;
            g.y = e.clientY;
            setCrop((c) =>
                c
                    ? clampCrop(img, {
                          ...c,
                          x: c.x - (dx / frame.width) * c.w,
                          y: c.y - (dy / frame.height) * c.h,
                      })
                    : c,
            );
            return;
        }

        if (g.kind === "pinch" && pointers.size >= 2) {
            const [a, b] = [...pointers.values()];
            const dist = Math.hypot(a.x - b.x, a.y - b.y);
            zoomAround((g.zoom * dist) / g.dist, g.fx, g.fy);
        }
    };

    const endPointer = (e: ReactPointerEvent) => {
        if (!pointersRef.current.delete(e.pointerId)) return;
        startGesture();
    };

    useEffect(() => {
        const stage = stageRef.current;
        if (!stage || !img || !fullCrop) return;
        const onWheel = (e: WheelEvent) => {
            e.preventDefault();
            const r = stage.getBoundingClientRect();
            const f = frameFor(r.width, r.height, ASPECT);
            const clamp01 = (n: number) => Math.min(1, Math.max(0, n));
            const fx = clamp01((e.clientX - r.left - f.left) / f.width);
            const fy = clamp01((e.clientY - r.top - f.top) / f.height);
            const factor = e.deltaY < 0 ? 1.1 : 1 / 1.1;
            setCrop((c) =>
                c
                    ? zoomedCrop(
                          img,
                          fullCrop,
                          c,
                          (fullCrop.w / c.w) * factor,
                          fx,
                          fy,
                          MIN_EDGE,
                      )
                    : c,
            );
        };
        stage.addEventListener("wheel", onWheel, { passive: false });
        return () => stage.removeEventListener("wheel", onWheel);
    }, [img, fullCrop, ASPECT, MIN_EDGE]);

    const handleSave = async () => {
        if (!img || !crop) return;
        const nameTrim = name.trim();
        if (!nameTrim) {
            setError("Name is required.");
            return;
        }
        if (nameTrim.length > 80) {
            setError("Name must be at most 80 characters.");
            return;
        }
        if (outW < MIN_EDGE || outW > MAX_EDGE) {
            setError(`Width must be between ${MIN_EDGE} and ${MAX_EDGE} px.`);
            return;
        }

        setPhase("compressing");
        setUpload(null);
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
            await onConfirm(
                outFile,
                {
                    width: fitted.outputWidth,
                    height: fitted.outputHeight,
                    bytes: outFile.size,
                },
                {
                    onProgress: (p) => {
                        setUpload(p);
                        setPhase(
                            p.total > 0 && p.loaded >= p.total
                                ? "finishing"
                                : "uploading",
                        );
                    },
                },
            );
        } catch (err) {
            setError(
                err instanceof Error ? err.message : "Could not save image.",
            );
        } finally {
            setPhase(null);
        }
    };

    // The photo moves under the fixed frame: frame px per source px.
    const imgBox = (() => {
        if (!img || !crop || !frame) return null;
        const scale = frame.width / (crop.w * img.naturalWidth);
        return {
            left: frame.left - crop.x * img.naturalWidth * scale,
            top: frame.top - crop.y * img.naturalHeight * scale,
            width: img.naturalWidth * scale,
            height: img.naturalHeight * scale,
        };
    })();

    const budgetPct =
        estimateBytes != null
            ? Math.min(100, Math.round((estimateBytes / MAX_BYTES) * 100))
            : 0;

    // Radix Dialog (shadcn base): focus trap, scroll lock, and Escape only
    // closes the top layer — a sheet underneath stays open.
    const blockWhileSaving = (e: Event) => {
        if (saving) e.preventDefault();
    };

    return (
        <DialogPrimitive.Root
            open
            onOpenChange={(open) => {
                if (!open && !saving) onCancel();
            }}
        >
            <DialogPrimitive.Portal>
                <DialogPrimitive.Overlay className="fixed inset-0 z-1300 bg-black/70 backdrop-blur-sm data-[state=open]:animate-in data-[state=open]:fade-in-0" />
                <DialogPrimitive.Content
                    aria-describedby={undefined}
                    onEscapeKeyDown={blockWhileSaving}
                    onPointerDownOutside={blockWhileSaving}
                    onInteractOutside={blockWhileSaving}
                    className="fixed top-1/2 left-1/2 z-1300 flex max-h-[min(94dvh,780px)] w-[calc(100%-2rem)] max-w-4xl -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-2xl border border-line bg-elev text-body shadow-2xl outline-none data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 lg:flex-row"
                >
                    {/* Clip: the crop box's 9999px dimming shadow must not cover the side panel. */}
                    <div className="relative min-h-[min(22rem,48dvh)] flex-1 overflow-hidden bg-[#0a0a0a] lg:min-h-125">
                        <div
                            ref={stageRef}
                            className={`absolute inset-0 bottom-9 cursor-grab touch-none active:cursor-grabbing ${
                                mode === "preview" ? "invisible" : ""
                            }`}
                            onPointerDown={onPointerDown}
                            onPointerMove={onPointerMove}
                            onPointerUp={endPointer}
                            onPointerCancel={endPointer}
                        >
                            {objectUrl && imgBox ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                    src={objectUrl}
                                    alt=""
                                    draggable={false}
                                    className="pointer-events-none absolute max-w-none select-none"
                                    style={{
                                        left: imgBox.left,
                                        top: imgBox.top,
                                        width: imgBox.width,
                                        height: imgBox.height,
                                    }}
                                />
                            ) : null}

                            {frame && mode === "crop" ? (
                                <div
                                    aria-hidden
                                    className="pointer-events-none absolute border-2 border-white shadow-[0_0_0_9999px_rgba(0,0,0,0.6)]"
                                    style={{
                                        left: frame.left,
                                        top: frame.top,
                                        width: frame.width,
                                        height: frame.height,
                                    }}
                                >
                                    <div className="absolute inset-y-0 left-1/3 w-px bg-white/35" />
                                    <div className="absolute inset-y-0 left-2/3 w-px bg-white/35" />
                                    <div className="absolute inset-x-0 top-1/3 h-px bg-white/35" />
                                    <div className="absolute inset-x-0 top-2/3 h-px bg-white/35" />
                                </div>
                            ) : null}
                        </div>

                        {mode === "preview" ? (
                            <div className="absolute inset-0 flex items-center justify-center bg-[#0a0a0a] p-6">
                                {previewUrl ? (
                                    // eslint-disable-next-line @next/next/no-img-element
                                    <img
                                        src={previewUrl}
                                        alt="Compressed JPEG preview"
                                        className="max-h-full max-w-full object-contain shadow-lg"
                                    />
                                ) : (
                                    <p className="font-mono text-xs text-white/70">
                                        {estimating ? "Encoding…" : "Preview"}
                                    </p>
                                )}
                            </div>
                        ) : null}

                        <div
                            className="pointer-events-none absolute bottom-3 left-3 flex flex-wrap gap-2 font-mono text-white"
                            style={{ fontSize: "11px" }}
                        >
                            <span className="rounded bg-black/80 px-2 py-1">
                                {mode === "preview"
                                    ? "JPG preview"
                                    : `${preset.aspectLabel} crop`}{" "}
                                · {outSize.width}×{outSize.height}
                            </span>
                            {estimateBytes != null ? (
                                <span className="rounded bg-black/80 px-2 py-1">
                                    {estimating
                                        ? "…"
                                        : formatBytes(estimateBytes)}
                                </span>
                            ) : null}
                            <span className="rounded bg-black/80 px-2 py-1">
                                Q {qualityPct}%
                            </span>
                        </div>
                    </div>

                    <div className="flex max-h-[46dvh] min-h-0 w-full shrink-0 flex-col border-t border-line lg:max-h-none lg:w-88 lg:border-t-0 lg:border-l">
                        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-5">
                            <div className="flex items-start justify-between gap-3">
                                <div className="min-w-0">
                                    <DialogPrimitive.Title className="font-display text-xl font-bold tracking-tight text-body">
                                        {preset.title}
                                    </DialogPrimitive.Title>
                                    <p className="mt-0.5 text-[13px] text-body/75">
                                        {subtitle ? `${subtitle} · ` : ""}
                                        {preset.aspectLabel} JPG · max{" "}
                                        {formatBytes(MAX_BYTES)}
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-line bg-surface text-body transition-colors hover:border-brand-500 hover:bg-brand-500/10 disabled:opacity-45"
                                    aria-label="Close"
                                    disabled={saving}
                                    onClick={onCancel}
                                >
                                    <Icon d={ICONS.close} />
                                </button>
                            </div>

                            <ul className="space-y-1.5 rounded-xl bg-surface px-3 py-2.5 text-[13px] text-body/90">
                                <li className="flex items-center gap-2">
                                    <span className="text-brand-ink">
                                        <Icon d={ICONS.move} size={15} />
                                    </span>
                                    Drag the photo to position it in the frame
                                </li>
                                <li className="flex items-center gap-2">
                                    <span className="text-brand-ink">
                                        <Icon d={ICONS.zoomIn} size={15} />
                                    </span>
                                    Pinch, scroll or use the slider to zoom
                                </li>
                            </ul>

                            {mode === "crop" ? (
                                <div className="space-y-2">
                                    <div className="flex items-center justify-between gap-2">
                                        <SectionLabel>Zoom</SectionLabel>
                                        <span className="rounded-md bg-surface px-2 py-0.5 font-mono text-xs font-semibold text-body">
                                            {zoom.toFixed(1)}×
                                        </span>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <ControlButton
                                            onClick={() =>
                                                zoomAround(zoom / ZOOM_STEP)
                                            }
                                            disabled={
                                                saving || !img || zoom <= 1.001
                                            }
                                            label="Zoom out — show more of the photo"
                                            className="h-10 w-10 shrink-0 px-0!"
                                        >
                                            <Icon d={ICONS.zoomOut} />
                                        </ControlButton>
                                        <input
                                            type="range"
                                            min={1}
                                            max={maxZoom}
                                            step={0.01}
                                            value={zoom}
                                            disabled={saving || !img || maxZoom <= 1}
                                            aria-label="Zoom"
                                            onChange={(e) =>
                                                zoomAround(Number(e.target.value))
                                            }
                                            className="min-w-0 flex-1 accent-brand-500"
                                        />
                                        <ControlButton
                                            onClick={() =>
                                                zoomAround(zoom * ZOOM_STEP)
                                            }
                                            disabled={
                                                saving ||
                                                !img ||
                                                zoom >= maxZoom - 0.001
                                            }
                                            label="Zoom in — tighter crop"
                                            className="h-10 w-10 shrink-0 px-0!"
                                        >
                                            <Icon d={ICONS.zoomIn} />
                                        </ControlButton>
                                        <ControlButton
                                            onClick={() =>
                                                fullCrop && setCrop(fullCrop)
                                            }
                                            disabled={saving || !fullCrop}
                                            label="Reset — fit the whole photo"
                                            className="h-10 w-10 shrink-0 px-0!"
                                        >
                                            <Icon d={ICONS.reset} />
                                        </ControlButton>
                                    </div>
                                </div>
                            ) : null}

                            {preset.simple ? (
                                <button
                                    type="button"
                                    onClick={() => setShowAdjust((v) => !v)}
                                    aria-expanded={showAdjust}
                                    disabled={saving}
                                    className="flex w-full items-center gap-3 rounded-xl border border-line bg-surface px-3 py-2.5 text-left transition-colors hover:border-brand-500 hover:bg-brand-500/10 disabled:opacity-45"
                                >
                                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-brand-500/15 text-brand-ink">
                                        <Icon d={ICONS.sliders} />
                                    </span>
                                    <span className="min-w-0 flex-1">
                                        <span className="block text-sm font-semibold text-body">
                                            {showAdjust
                                                ? "Hide size & quality"
                                                : "Adjust size & quality"}
                                        </span>
                                        <span className="block text-xs text-body/70">
                                            {outSize.width}×{outSize.height} ·
                                            quality {qualityPct}
                                            %
                                            {estimateBytes != null
                                                ? ` · ${formatBytes(estimateBytes)}`
                                                : ""}
                                        </span>
                                    </span>
                                    <span
                                        className={`text-body/70 transition-transform ${showAdjust ? "rotate-180" : ""}`}
                                    >
                                        <Icon d={ICONS.chevron} />
                                    </span>
                                </button>
                            ) : null}

                            {showAdjust ? (
                                <div className="space-y-4">
                                    <label className="block">
                                        <SectionLabel>File name</SectionLabel>
                                        <input
                                            value={name}
                                            disabled={saving}
                                            onChange={(e) =>
                                                setName(e.target.value)
                                            }
                                            className="mt-1.5 w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm text-body outline-none focus:border-brand-500"
                                        />
                                    </label>

                                    <div>
                                        <SectionLabel>
                                            Size ({preset.aspectLabel}, px)
                                        </SectionLabel>
                                        <div className="mt-1.5 flex items-center gap-2">
                                            <label className="min-w-0 flex-1">
                                                <span className="sr-only">
                                                    Width
                                                </span>
                                                <input
                                                    type="number"
                                                    min={MIN_EDGE}
                                                    max={MAX_EDGE}
                                                    value={outW}
                                                    disabled={saving}
                                                    onChange={(e) =>
                                                        setSizeLinked(
                                                            Number(
                                                                e.target.value,
                                                            ) || MIN_EDGE,
                                                        )
                                                    }
                                                    className="w-full rounded-xl border border-line bg-surface px-3 py-2 font-mono text-sm text-body outline-none focus:border-brand-500"
                                                />
                                            </label>
                                            <span
                                                className="text-body/60"
                                                aria-hidden
                                            >
                                                ×
                                            </span>
                                            <label className="min-w-0 flex-1">
                                                <span className="sr-only">
                                                    Height
                                                </span>
                                                <input
                                                    type="number"
                                                    min={heightFor(MIN_EDGE)}
                                                    max={heightFor(MAX_EDGE)}
                                                    value={outH}
                                                    disabled={saving}
                                                    onChange={(e) =>
                                                        setSizeLinked(
                                                            (Number(
                                                                e.target.value,
                                                            ) ||
                                                                heightFor(
                                                                    MIN_EDGE,
                                                                )) * ASPECT,
                                                        )
                                                    }
                                                    className="w-full rounded-xl border border-line bg-surface px-3 py-2 font-mono text-sm text-body outline-none focus:border-brand-500"
                                                />
                                            </label>
                                        </div>
                                    </div>

                                    <div>
                                        <div className="flex items-center justify-between gap-2">
                                            <SectionLabel>Quality</SectionLabel>
                                            <span className="rounded-md bg-surface px-2 py-0.5 font-mono text-xs font-semibold text-body">
                                                {qualityPct}%
                                            </span>
                                        </div>
                                        <div className="mt-2 flex items-center gap-2">
                                            <ControlButton
                                                onClick={() =>
                                                    stepQuality(-QUALITY_STEP)
                                                }
                                                disabled={
                                                    saving ||
                                                    qualityPct <= QUALITY_MIN
                                                }
                                                label="Lower quality (smaller file)"
                                                className="h-9 w-9 shrink-0 px-0!"
                                            >
                                                <Icon d={ICONS.minus} />
                                            </ControlButton>
                                            <input
                                                type="range"
                                                min={QUALITY_MIN}
                                                max={QUALITY_MAX}
                                                step={1}
                                                value={qualityPct}
                                                disabled={saving}
                                                aria-label="Quality"
                                                onChange={(e) => {
                                                    setQualityPct(
                                                        Number(e.target.value),
                                                    );
                                                    setMode("preview");
                                                }}
                                                className="min-w-0 flex-1 accent-brand-500"
                                            />
                                            <ControlButton
                                                onClick={() =>
                                                    stepQuality(QUALITY_STEP)
                                                }
                                                disabled={
                                                    saving ||
                                                    qualityPct >= QUALITY_MAX
                                                }
                                                label="Higher quality (bigger file)"
                                                className="h-9 w-9 shrink-0 px-0!"
                                            >
                                                <Icon d={ICONS.plus} />
                                            </ControlButton>
                                        </div>
                                        <p className="mt-1.5 text-xs text-body/70">
                                            Lower = smaller file, faster upload.
                                            Higher = sharper.
                                        </p>
                                    </div>

                                    <div>
                                        <SectionLabel>View</SectionLabel>
                                        <div className="mt-1.5 grid grid-cols-2 gap-2">
                                            <ControlButton
                                                active={mode === "crop"}
                                                onClick={() => setMode("crop")}
                                            >
                                                Crop
                                            </ControlButton>
                                            <ControlButton
                                                active={mode === "preview"}
                                                onClick={() =>
                                                    setMode("preview")
                                                }
                                            >
                                                Quality preview
                                            </ControlButton>
                                        </div>
                                    </div>
                                </div>
                            ) : null}

                            {estimateBytes != null ? (
                                <div>
                                    <div className="flex items-center justify-between text-xs text-body/80">
                                        <span>File size</span>
                                        <span className="font-mono">
                                            {formatBytes(estimateBytes)} /{" "}
                                            {formatBytes(MAX_BYTES)}
                                        </span>
                                    </div>
                                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface">
                                        <div
                                            className={`h-full rounded-full ${overLimit ? "bg-amber-500" : "bg-emerald-500"}`}
                                            style={{ width: `${budgetPct}%` }}
                                        />
                                    </div>
                                    {overLimit ? (
                                        <p
                                            className="mt-1 text-xs text-amber-500"
                                            role="status"
                                        >
                                            {preset.simple
                                                ? "A bit big — it will be compressed further when you save."
                                                : `Over ${formatBytes(MAX_BYTES)} — lower quality or size.`}
                                        </p>
                                    ) : null}
                                </div>
                            ) : null}

                            {shownError ? (
                                <p
                                    className="rounded-xl border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-500"
                                    role="alert"
                                >
                                    {shownError}
                                </p>
                            ) : null}
                        </div>

                        <div className="space-y-3 border-t border-line p-4">
                            {phase ? (
                                <UploadStatus phase={phase} progress={upload} />
                            ) : null}
                            <div className="flex gap-2">
                                <button
                                    type="button"
                                    disabled={saving || !img || !crop}
                                    onClick={() => void handleSave()}
                                    className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-full bg-brand-600 px-4 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-brand-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
                                >
                                    <Icon
                                        d={saving ? ICONS.upload : ICONS.check}
                                    />
                                    {saving
                                        ? phase === "compressing"
                                            ? "Compressing…"
                                            : "Uploading…"
                                        : (preset.confirmLabel ??
                                          "Save & upload")}
                                </button>
                                <button
                                    type="button"
                                    disabled={saving}
                                    onClick={onCancel}
                                    className="inline-flex h-11 items-center justify-center rounded-full border border-line bg-surface px-5 text-sm font-semibold text-body transition-colors hover:border-brand-500 hover:bg-brand-500/10 disabled:cursor-not-allowed disabled:opacity-45"
                                >
                                    Cancel
                                </button>
                            </div>
                        </div>
                    </div>
                </DialogPrimitive.Content>
            </DialogPrimitive.Portal>
        </DialogPrimitive.Root>
    );
}
