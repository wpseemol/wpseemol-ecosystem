"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useAuth } from "./AuthProvider";
import { Sheet } from "./sheet";
import {
    createPlace,
    PLACE_CATEGORIES,
    type PlaceCategory,
    type SavedPlace,
} from "@/lib/places";
import type { Coords } from "@/lib/types";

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
        try {
            const place = await createPlace({
                name: name.trim(),
                category,
                landmark: landmark.trim() || null,
                address: addr.trim() || null,
                lat: coords.lat,
                lng: coords.lng,
                accuracyM: coords.accuracy ?? null,
            });
            setSaved(place);
            onSaved?.(place);
        } catch (err) {
            setError(err instanceof Error ? err.message : "Could not save.");
        } finally {
            setSaving(false);
        }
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
                    {saving ? "Saving…" : "Save place"}
                </button>
            </form>
        </Sheet>
    );
}
