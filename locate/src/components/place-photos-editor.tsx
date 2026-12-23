"use client";

import { useRef, useState } from "react";
import ImageSaveForWebModal, { type SavedImageMeta } from "./ImageSaveForWebModal";
import type { UploadProgressHandler } from "@/lib/upload-with-progress";
import { MAX_PLACE_PHOTOS, PLACE_PHOTO_PRESET } from "@/lib/place-photos";
import { PROFILE_SOURCE } from "@/lib/validate-profile";

export type EditorPhoto = {
    key: string;
    url: string;
    /** Shows a spinner overlay (uploading / deleting). */
    busy?: boolean;
    /** Real upload progress 0–100; shows a % bar instead of the spinner. */
    progress?: number;
};

type Props = {
    photos: EditorPhoto[];
    onCropped: (
        file: File,
        meta: SavedImageMeta,
        onProgress: UploadProgressHandler,
    ) => void | Promise<void>;
    onRemove: (key: string) => void;
    onMakeCover?: (key: string) => void;
    disabled?: boolean;
};

function CameraIcon() {
    return (
        <svg viewBox="0 0 24 24" width={22} height={22} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M4 8.5A1.5 1.5 0 0 1 5.5 7h2l1.5-2h6l1.5 2h2A1.5 1.5 0 0 1 20 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5Z" />
            <circle cx="12" cy="13" r="3.2" />
        </svg>
    );
}

/** 4:3 thumbnails + "Add photos" tile. Picks several files, crops them one by one. */
export function PlacePhotosEditor({ photos, onCropped, onRemove, onMakeCover, disabled }: Props) {
    const inputRef = useRef<HTMLInputElement>(null);
    const [queue, setQueue] = useState<File[]>([]);
    const [queueTotal, setQueueTotal] = useState(0);
    const remaining = MAX_PLACE_PHOTOS - photos.length;

    function onPick(list: FileList | null) {
        const files = Array.from(list ?? []).slice(0, Math.max(0, remaining));
        if (inputRef.current) inputRef.current.value = "";
        if (!files.length) return;
        setQueue(files);
        setQueueTotal(files.length);
    }

    const next = () => setQueue((q) => q.slice(1));
    const current = queue[0];

    return (
        <div>
            <ul className="grid grid-cols-3 gap-2">
                {photos.map((p, i) => (
                    <li key={p.key} className="group relative aspect-[4/3] overflow-hidden rounded-xl border border-line bg-surface">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={p.url} alt={`Photo ${i + 1}`} className="h-full w-full object-cover" />
                        {i === 0 ? (
                            <span className="absolute bottom-1 left-1 rounded-md bg-black/70 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                                Cover
                            </span>
                        ) : onMakeCover ? (
                            <button
                                type="button"
                                disabled={disabled || p.busy}
                                onClick={() => onMakeCover(p.key)}
                                className="absolute bottom-1 left-1 rounded-md bg-black/60 px-1.5 py-0.5 text-[10px] font-medium text-white disabled:opacity-50"
                            >
                                Make cover
                            </button>
                        ) : null}
                        <button
                            type="button"
                            aria-label={`Remove photo ${i + 1}`}
                            disabled={disabled || p.busy}
                            onClick={() => onRemove(p.key)}
                            className="absolute top-1 right-1 grid h-7 w-7 place-items-center rounded-full bg-black/65 text-white disabled:opacity-50"
                        >
                            <svg viewBox="0 0 24 24" width={14} height={14} fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" aria-hidden>
                                <path d="M6 6l12 12M18 6 6 18" />
                            </svg>
                        </button>
                        {p.progress != null ? (
                            <span className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-black/55 px-3 text-white">
                                <span className="font-mono text-[12px] font-semibold">
                                    {p.progress >= 100 ? "Saving…" : `${p.progress}%`}
                                </span>
                                <span className="h-1.5 w-full overflow-hidden rounded-full bg-white/25">
                                    <span
                                        className="block h-full rounded-full bg-white transition-[width] duration-200"
                                        style={{ width: `${p.progress}%` }}
                                    />
                                </span>
                            </span>
                        ) : p.busy ? (
                            <span className="absolute inset-0 grid place-items-center bg-black/45">
                                <span className="h-6 w-6 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                            </span>
                        ) : null}
                    </li>
                ))}
                {remaining > 0 ? (
                    <li>
                        <button
                            type="button"
                            disabled={disabled}
                            onClick={() => inputRef.current?.click()}
                            className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-line bg-surface text-muted transition-colors hover:border-brand-500 hover:text-brand-ink disabled:opacity-60"
                        >
                            <CameraIcon />
                            <span className="text-[12px] font-medium">
                                {photos.length ? "Add more" : "Add photos"}
                            </span>
                            <span className="text-[10px]">{remaining} left</span>
                        </button>
                    </li>
                ) : null}
            </ul>
            <input
                ref={inputRef}
                type="file"
                accept={PROFILE_SOURCE.acceptAttr}
                multiple
                className="hidden"
                onChange={(e) => onPick(e.target.files)}
            />
            <p className="mt-1.5 text-[12px] text-muted">
                Up to {MAX_PLACE_PHOTOS} photos · cropped 4:3 · each under 500 KB.
            </p>

            {current ? (
                <ImageSaveForWebModal
                    key={`${current.name}-${queue.length}`}
                    file={current}
                    preset={PLACE_PHOTO_PRESET}
                    subtitle={
                        queueTotal > 1
                            ? `Photo ${queueTotal - queue.length + 1} of ${queueTotal}`
                            : undefined
                    }
                    onCancel={next}
                    onConfirm={async (file, meta, { onProgress }) => {
                        await onCropped(file, meta, onProgress);
                        next();
                    }}
                />
            ) : null}
        </div>
    );
}
