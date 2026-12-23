"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useAuth } from "./AuthProvider";
import type { SavedImageMeta } from "./ImageSaveForWebModal";
import { PhotoPrivacySwitch } from "./photo-privacy-switch";
import { PlacePhotosEditor } from "./place-photos-editor";
import { Sheet } from "./sheet";
import { uploadPlacePhoto } from "@/lib/place-photos";
import {
    createPlace,
    PLACE_CATEGORIES,
    type PlaceCategory,
    type SavedPlace,
} from "@/lib/places";
import type { Coords } from "@/lib/types";

type PendingPhoto = { key: string; url: string; file: File; meta: SavedImageMeta };

type Props = {
    coords: Coords;
    address?: string | null;
    onClose: () => void;
    onSaved?: (place: SavedPlace) => void;
};

const INPUT =
    "w-full rounded-xl border border-line bg-surface px-3.5 py-3 text-[15px] text-body outline-none transition-colors placeholder:text-muted/70 focus:border-brand-500";
const LABEL = "mb-1.5 block text-[13px] font-medium text-body";

const DEFAULT_NAME: Record<PlaceCategory, string> = {
    home: "Home",
    school: "School",
    work: "Work",
    shop: "Shop",
    other: "",
};

/** Save the current pin with the user's own name + landmark (login required). */
export function SavePlaceSheet({ coords, address, onClose, onSaved }: Props) {
    const { user, loading } = useAuth();
    const [category, setCategory] = useState<PlaceCategory>("home");
    const [name, setName] = useState("Home");
    const [landmark, setLandmark] = useState("");
    const [addr, setAddr] = useState(address ?? "");
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [saved, setSaved] = useState<SavedPlace | null>(null);
    const [photos, setPhotos] = useState<PendingPhoto[]>([]);
    const [photoPct, setPhotoPct] = useState<Record<string, number>>({});
    const [photosPublic, setPhotosPublic] = useState(false);
    const [progress, setProgress] = useState<string | null>(null);
    const [photoError, setPhotoError] = useState<string | null>(null);
    const photosRef = useRef(photos);
    useEffect(() => {
        photosRef.current = photos;
    }, [photos]);

    useEffect(
        () => () => photosRef.current.forEach((p) => URL.revokeObjectURL(p.url)),
        [],
    );

    function addPhoto(file: File, meta: SavedImageMeta) {
        const key = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
        setPhotos((list) => [...list, { key, file, meta, url: URL.createObjectURL(file) }]);
    }

    function removePhoto(key: string) {
        setPhotos((list) => {
            const hit = list.find((p) => p.key === key);
            if (hit) URL.revokeObjectURL(hit.url);
            return list.filter((p) => p.key !== key);
        });
    }

    function makeCover(key: string) {
        setPhotos((list) => {
            const hit = list.find((p) => p.key === key);
            return hit ? [hit, ...list.filter((p) => p.key !== key)] : list;
        });
    }

    function pickCategory(next: PlaceCategory) {
        setCategory(next);
        const prevDefault = DEFAULT_NAME[category];
        if (!name.trim() || name === prevDefault) setName(DEFAULT_NAME[next]);
    }

    async function onSubmit(e: FormEvent) {
        e.preventDefault();
        if (!name.trim()) {
            setError("Give the place a name, e.g. “Home” or “My school”.");
            return;
        }
        setSaving(true);
        setError(null);
        let place: SavedPlace;
        try {
            place = await createPlace({
                name: name.trim(),
                category,
                landmark: landmark.trim() || null,
                address: addr.trim() || null,
                lat: coords.lat,
                lng: coords.lng,
                accuracyM: coords.accuracy ?? null,
                photosPublic,
            });
        } catch (err) {
            setError(err instanceof Error ? err.message : "Could not save.");
            setSaving(false);
            return;
        }

        let failed = 0;
        for (const [i, p] of photos.entries()) {
            const label = `Uploading photo ${i + 1} of ${photos.length}`;
            setProgress(`${label}…`);
            setPhotoPct((m) => ({ ...m, [p.key]: 0 }));
            try {
                place = await uploadPlacePhoto(place.id, p.file, p.meta, ({ loaded, total }) => {
                    const pct = total > 0 ? Math.round((loaded / total) * 100) : 0;
                    setProgress(pct >= 100 ? `${label} · saving…` : `${label} · ${pct}%`);
                    setPhotoPct((m) => ({ ...m, [p.key]: pct }));
                });
            } catch {
                failed += 1;
            }
            setPhotoPct((m) => {
                const rest = { ...m };
                delete rest[p.key];
                return rest;
            });
        }
        if (failed) {
            setPhotoError(
                `${failed} photo${failed > 1 ? "s" : ""} could not upload — add ${failed > 1 ? "them" : "it"} again from Saved places.`,
            );
        }
        setProgress(null);
        setSaving(false);
        setSaved(place);
        onSaved?.(place);
    }

    if (loading) {
        return (
            <Sheet title="Save this place" onClose={onClose}>
                <p className="py-6 text-center text-sm text-muted">Checking your account…</p>
            </Sheet>
        );
    }

    if (!user) {
        return (
            <Sheet title="Save this place" onClose={onClose}>
                <p className="text-[15px] text-muted">
                    Map not showing your home or school name correctly? Save the
                    exact pin with your own landmark — then share it any time.
                </p>
                <p className="mt-3 text-[15px] text-body">
                    Log in with Google to keep your saved places.
                </p>
                <Link
                    href="/login?next=/get-location"
                    className="mt-5 inline-flex h-12 w-full items-center justify-center rounded-xl bg-brand-600 text-[15px] font-semibold text-white"
                >
                    Log in to save
                </Link>
                <button
                    type="button"
                    onClick={onClose}
                    className="mt-2 h-11 w-full rounded-xl text-sm text-muted"
                >
                    Not now
                </button>
            </Sheet>
        );
    }

    if (saved) {
        return (
            <Sheet title="Place saved" onClose={onClose}>
                <p className="text-[15px] text-body">
                    <span className="font-semibold">{saved.name}</span> is in your
                    saved places.
                </p>
                {saved.landmark ? (
                    <p className="mt-1 text-sm text-muted">Landmark: {saved.landmark}</p>
                ) : null}
                {saved.photos.length ? (
                    <div className="mt-3 grid grid-cols-3 gap-2">
                        {saved.photos.slice(0, 3).map((p) => (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img key={p.id} src={p.url} alt="" className="aspect-[4/3] w-full rounded-lg object-cover" />
                        ))}
                    </div>
                ) : null}
                {photoError ? <p className="mt-2 text-sm text-danger">{photoError}</p> : null}
                <Link
                    href="/places"
                    className="mt-5 inline-flex h-12 w-full items-center justify-center rounded-xl bg-brand-600 text-[15px] font-semibold text-white"
                >
                    View &amp; share saved places
                </Link>
                <button
                    type="button"
                    onClick={onClose}
                    className="mt-2 h-11 w-full rounded-xl text-sm text-muted"
                >
                    Done
                </button>
            </Sheet>
        );
    }

    return (
        <Sheet title="Save this place" onClose={onClose}>
            <form onSubmit={onSubmit} className="flex flex-col gap-4">
                <div>
                    <span className={LABEL}>Type</span>
                    <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Place type">
                        {PLACE_CATEGORIES.map((c) => (
                            <button
                                key={c.id}
                                type="button"
                                role="radio"
                                aria-checked={category === c.id}
                                onClick={() => pickCategory(c.id)}
                                className={`rounded-full border px-3.5 py-1.5 text-sm transition-colors ${
                                    category === c.id
                                        ? "border-brand-500 bg-brand-500 text-white"
                                        : "border-line bg-surface text-muted"
                                }`}
                            >
                                {c.label}
                            </button>
                        ))}
                    </div>
                </div>

                <label className="block">
                    <span className={LABEL}>Name</span>
                    <input
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        maxLength={80}
                        placeholder="e.g. My home, Rahim's school"
                        className={INPUT}
                        required
                    />
                </label>

                <label className="block">
                    <span className={LABEL}>
                        Landmark{" "}
                        <span className="font-normal text-muted">(helps people find you)</span>
                    </span>
                    <textarea
                        value={landmark}
                        onChange={(e) => setLandmark(e.target.value)}
                        maxLength={300}
                        rows={2}
                        placeholder="e.g. Blue gate, opposite Sonadanga mosque, 3rd floor"
                        className={`${INPUT} resize-none`}
                    />
                </label>

                <label className="block">
                    <span className={LABEL}>Address</span>
                    <textarea
                        value={addr}
                        onChange={(e) => setAddr(e.target.value)}
                        maxLength={500}
                        rows={2}
                        className={`${INPUT} resize-none`}
                    />
                </label>

                <div>
                    <span className={LABEL}>
                        Photos{" "}
                        <span className="font-normal text-muted">(gate, building, street sign)</span>
                    </span>
                    <PlacePhotosEditor
                        photos={photos.map((p) => ({ key: p.key, url: p.url, progress: photoPct[p.key] }))}
                        onCropped={addPhoto}
                        onRemove={removePhoto}
                        onMakeCover={makeCover}
                        disabled={saving}
                    />
                </div>

                {photos.length ? (
                    <PhotoPrivacySwitch
                        checked={photosPublic}
                        onChange={setPhotosPublic}
                        disabled={saving}
                        description="Off: only you see the photos. You can still choose per friend later."
                    />
                ) : null}

                <p className="font-mono text-[12px] text-muted">
                    Pin: {coords.lat.toFixed(6)}, {coords.lng.toFixed(6)}
                    {coords.accuracy != null ? ` · ±${Math.round(coords.accuracy)}m` : ""}
                </p>

                {error ? (
                    <p role="alert" className="rounded-xl border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">
                        {error}
                    </p>
                ) : null}

                <button
                    type="submit"
                    disabled={saving}
                    className="h-12 rounded-xl bg-brand-600 text-[15px] font-semibold text-white transition-opacity disabled:opacity-70"
                >
                    {progress ?? (saving ? "Saving…" : "Save place")}
                </button>
            </form>
        </Sheet>
    );
}
