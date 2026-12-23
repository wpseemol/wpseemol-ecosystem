"use client";

import { useState } from "react";
import type { SavedImageMeta } from "./ImageSaveForWebModal";
import type { UploadProgressHandler } from "@/lib/upload-with-progress";
import { PhotoPrivacySwitch } from "./photo-privacy-switch";
import { PlacePhotosEditor, type EditorPhoto } from "./place-photos-editor";
import { Sheet } from "./sheet";
import {
    deletePlacePhoto,
    reorderPlacePhotos,
    uploadPlacePhoto,
} from "@/lib/place-photos";
import { updatePlace, type SavedPlace } from "@/lib/places";

type Props = {
    place: SavedPlace;
    onChange: (p: SavedPlace) => void;
    onClose: () => void;
};

/** Add / remove / reorder photos of a saved place — every change saves at once. */
export function PlacePhotosSheet({ place, onChange, onClose }: Props) {
    const [uploading, setUploading] = useState<EditorPhoto[]>([]);
    const [busyIds, setBusyIds] = useState<string[]>([]);
    const [savingPrivacy, setSavingPrivacy] = useState(false);
    const [error, setError] = useState<string | null>(null);

    async function attempt<T>(fn: () => Promise<T>): Promise<T | null> {
        setError(null);
        try {
            return await fn();
        } catch (err) {
            setError(err instanceof Error ? err.message : "Something went wrong.");
            return null;
        }
    }

    async function add(file: File, meta: SavedImageMeta, onProgress: UploadProgressHandler) {
        const temp: EditorPhoto = {
            key: `up-${Date.now()}`,
            url: URL.createObjectURL(file),
            busy: true,
            progress: 0,
        };
        setUploading((u) => [...u, temp]);
        const next = await attempt(() =>
            uploadPlacePhoto(place.id, file, meta, (p) => {
                onProgress(p);
                const pct = p.total > 0 ? Math.round((p.loaded / p.total) * 100) : 0;
                setUploading((u) => u.map((x) => (x.key === temp.key ? { ...x, progress: pct } : x)));
            }),
        );
        setUploading((u) => u.filter((x) => x.key !== temp.key));
        URL.revokeObjectURL(temp.url);
        if (next) onChange(next);
    }

    async function remove(id: string) {
        if (id.startsWith("up-")) return;
        setBusyIds((b) => [...b, id]);
        const next = await attempt(() => deletePlacePhoto(place.id, id));
        setBusyIds((b) => b.filter((x) => x !== id));
        if (next) onChange(next);
    }

    async function makeCover(id: string) {
        const ids = [id, ...place.photos.map((p) => p.id).filter((x) => x !== id)];
        setBusyIds(ids);
        const next = await attempt(() => reorderPlacePhotos(place.id, ids));
        setBusyIds([]);
        if (next) onChange(next);
    }

    async function setPublic(photosPublic: boolean) {
        setSavingPrivacy(true);
        const next = await attempt(() => updatePlace(place.id, { photosPublic }));
        setSavingPrivacy(false);
        if (next) onChange(next);
    }

    const photos: EditorPhoto[] = [
        ...place.photos.map((p) => ({ key: p.id, url: p.url, busy: busyIds.includes(p.id) })),
        ...uploading,
    ];

    return (
        <Sheet title={`Photos · ${place.name}`} onClose={onClose}>
            <div className="flex flex-col gap-4">
                <PlacePhotosEditor
                    photos={photos}
                    onCropped={add}
                    onRemove={(key) => void remove(key)}
                    onMakeCover={(key) => void makeCover(key)}
                />
                <PhotoPrivacySwitch
                    checked={place.photosPublic}
                    onChange={(v) => void setPublic(v)}
                    disabled={savingPrivacy}
                    label="Show photos on the public link"
                    description={
                        place.photosPublic
                            ? "Anyone you send the link to can see these photos."
                            : "Off: link viewers see the pin only. Friends you send it to can be allowed one by one."
                    }
                />
                {error ? <p role="alert" className="text-sm text-danger">{error}</p> : null}
                <button
                    type="button"
                    onClick={onClose}
                    className="h-12 rounded-xl bg-brand-600 text-[15px] font-semibold text-white"
                >
                    Done
                </button>
            </div>
        </Sheet>
    );
}
