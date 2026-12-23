"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useAuth } from "./AuthProvider";
import { CopyButton } from "./copy-button";
import { FieldError } from "./field-error";
import { PhotoGallery } from "./photo-gallery";
import { PlacePhotosSheet } from "./place-photos-sheet";
import { SendPlaceSheet } from "./send-place-sheet";
import { ShareLocation } from "./share-location";
import { SharedWithMe } from "./shared-with-me";
import { Sheet } from "./sheet";
import { SiteFooter } from "./site-footer";
import { PlacesTopAd, WithFeedAds } from "./places-ads";
import { useInboxUnseen } from "./use-inbox-unseen";
import {
    deletePlace,
    listPlaces,
    PLACE_CATEGORIES,
    sharePlace,
    unsharePlace,
    updatePlace,
    type PlaceCategory,
    type SavedPlace,
} from "@/lib/places";
import { checkPlaceFields, LIMITS, type PlaceFieldErrors } from "@/lib/form-validation";
import { directionsUrl } from "@/lib/share";
import { locateSiteUrl } from "@/lib/site";

const INPUT =
    "w-full rounded-xl border border-line bg-surface px-3.5 py-3 text-[15px] text-body outline-none transition-colors placeholder:text-muted/70 focus:border-brand-500";

function publicLink(slug: string) {
    return `${locateSiteUrl()}/p/${slug}`;
}

function CategoryIcon({ category }: { category: PlaceCategory }) {
    const p = {
        viewBox: "0 0 24 24",
        width: 20,
        height: 20,
        fill: "none",
        stroke: "currentColor",
        strokeWidth: 1.8,
        strokeLinecap: "round" as const,
        strokeLinejoin: "round" as const,
        "aria-hidden": true,
    };
    switch (category) {
        case "home":
            return (
                <svg {...p}>
                    <path d="M3.5 10.5 12 3.5l8.5 7" />
                    <path d="M5.5 9v11h13V9" />
                </svg>
            );
        case "school":
            return (
                <svg {...p}>
                    <path d="m2.5 9 9.5-5 9.5 5-9.5 5Z" />
                    <path d="M6.5 11v5c0 1.5 2.5 3 5.5 3s5.5-1.5 5.5-3v-5" />
                </svg>
            );
        case "work":
            return (
                <svg {...p}>
                    <rect x="3" y="7" width="18" height="13" rx="2" />
                    <path d="M8.5 7V5.5A1.5 1.5 0 0 1 10 4h4a1.5 1.5 0 0 1 1.5 1.5V7" />
                </svg>
            );
        case "shop":
            return (
                <svg {...p}>
                    <path d="M4 9h16l-1 11H5Z" />
                    <path d="M8.5 9V7a3.5 3.5 0 0 1 7 0v2" />
                </svg>
            );
        default:
            return (
                <svg {...p}>
                    <path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11Z" />
                    <circle cx="12" cy="10" r="2.3" />
                </svg>
            );
    }
}

function EditPlaceSheet({
    place,
    onClose,
    onSaved,
}: {
    place: SavedPlace;
    onClose: () => void;
    onSaved: (p: SavedPlace) => void;
}) {
    const [name, setName] = useState(place.name);
    const [category, setCategory] = useState<PlaceCategory>(place.category);
    const [landmark, setLandmark] = useState(place.landmark ?? "");
    const [address, setAddress] = useState(place.address ?? "");
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [fieldErrors, setFieldErrors] = useState<PlaceFieldErrors>({});

    async function onSubmit(e: FormEvent) {
        e.preventDefault();
        const checked = checkPlaceFields({ name, landmark, address });
        setFieldErrors(checked.errors);
        if (!checked.ok) return;
        setSaving(true);
        setError(null);
        try {
            onSaved(
                await updatePlace(place.id, {
                    name: checked.values.name,
                    category,
                    landmark: checked.values.landmark,
                    address: checked.values.address,
                }),
            );
        } catch (err) {
            setError(err instanceof Error ? err.message : "Could not save.");
            setSaving(false);
        }
    }

    return (
        <Sheet
            title="Edit place"
            description="Change the name, type, landmark or address."
            size="md"
            onClose={onClose}
            footer={
                <button
                    type="submit"
                    form="edit-place-form"
                    disabled={saving}
                    className="h-12 w-full rounded-xl bg-brand-600 text-[15px] font-semibold text-white disabled:opacity-70"
                >
                    {saving ? "Saving…" : "Save changes"}
                </button>
            }
        >
            <form id="edit-place-form" onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
                <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Place type">
                    {PLACE_CATEGORIES.map((c) => (
                        <button
                            key={c.id}
                            type="button"
                            role="radio"
                            aria-checked={category === c.id}
                            onClick={() => setCategory(c.id)}
                            className={`rounded-full border px-3.5 py-1.5 text-sm ${
                                category === c.id
                                    ? "border-brand-500 bg-brand-500 text-white"
                                    : "border-line bg-surface text-body hover:border-brand-500"
                            }`}
                        >
                            {c.label}
                        </button>
                    ))}
                </div>
                <label className="block">
                    <span className="mb-1.5 block text-[13px] font-medium">Name</span>
                    <input
                        value={name}
                        onChange={(e) => {
                            setName(e.target.value);
                            setFieldErrors((f) => ({ ...f, name: undefined }));
                        }}
                        maxLength={LIMITS.placeName}
                        required
                        className={`${INPUT} ${fieldErrors.name ? "border-danger" : ""}`}
                        aria-invalid={Boolean(fieldErrors.name)}
                        aria-describedby={fieldErrors.name ? "edit-name-error" : undefined}
                    />
                    <FieldError id="edit-name-error" error={fieldErrors.name} />
                </label>
                <div className="grid gap-4 sm:grid-cols-2">
                    <label className="block">
                        <span className="mb-1.5 block text-[13px] font-medium">Landmark</span>
                        <textarea
                            value={landmark}
                            onChange={(e) => {
                                setLandmark(e.target.value);
                                setFieldErrors((f) => ({ ...f, landmark: undefined }));
                            }}
                            maxLength={LIMITS.landmark}
                            rows={3}
                            className={`${INPUT} resize-none ${fieldErrors.landmark ? "border-danger" : ""}`}
                            aria-invalid={Boolean(fieldErrors.landmark)}
                            aria-describedby={fieldErrors.landmark ? "edit-landmark-error" : undefined}
                        />
                        <FieldError id="edit-landmark-error" error={fieldErrors.landmark} />
                    </label>
                    <label className="block">
                        <span className="mb-1.5 block text-[13px] font-medium">Address</span>
                        <textarea
                            value={address}
                            onChange={(e) => {
                                setAddress(e.target.value);
                                setFieldErrors((f) => ({ ...f, address: undefined }));
                            }}
                            maxLength={LIMITS.address}
                            rows={3}
                            className={`${INPUT} resize-none ${fieldErrors.address ? "border-danger" : ""}`}
                            aria-invalid={Boolean(fieldErrors.address)}
                            aria-describedby={fieldErrors.address ? "edit-address-error" : undefined}
                        />
                        <FieldError id="edit-address-error" error={fieldErrors.address} />
                    </label>
                </div>
                {error ? <p role="alert" className="text-sm text-danger">{error}</p> : null}
            </form>
        </Sheet>
    );
}

type PlaceSheet = { kind: "edit" | "photos" | "send"; id: string };

function PlaceCard({
    place,
    onChange,
    onDelete,
    onOpen,
}: {
    place: SavedPlace;
    onChange: (p: SavedPlace) => void;
    onDelete: (id: string) => void;
    onOpen: (kind: PlaceSheet["kind"]) => void;
}) {
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const link = place.shareSlug ? publicLink(place.shareSlug) : null;

    async function run(fn: () => Promise<void>) {
        setBusy(true);
        setError(null);
        try {
            await fn();
        } catch (err) {
            setError(err instanceof Error ? err.message : "Something went wrong.");
        } finally {
            setBusy(false);
        }
    }

    return (
        <li className="rounded-card border border-line bg-elev p-4 sm:p-5">
            {place.photos.length ? (
                <div className="mb-3">
                    <PhotoGallery photos={place.photos} title={place.name} />
                </div>
            ) : null}
            <div className="flex items-start gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-500/12 text-brand-ink">
                    <CategoryIcon category={place.category} />
                </span>
                <div className="min-w-0 flex-1">
                    <h2 className="truncate font-display text-lg leading-tight text-body">{place.name}</h2>
                    {place.landmark ? (
                        <p className="mt-0.5 text-[14px] text-body">{place.landmark}</p>
                    ) : null}
                    {place.address ? (
                        <p className="mt-0.5 line-clamp-2 text-[13px] text-muted">{place.address}</p>
                    ) : null}
                    <p className="mt-1 font-mono text-[12px] text-muted">
                        {place.lat.toFixed(6)}, {place.lng.toFixed(6)}
                    </p>
                </div>
                <button
                    type="button"
                    onClick={() => onOpen("edit")}
                    className="shrink-0 rounded-lg border border-line px-2.5 py-1.5 text-xs text-muted hover:text-body"
                >
                    Edit
                </button>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2">
                <button
                    type="button"
                    onClick={() => onOpen("photos")}
                    className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-line bg-surface text-sm text-body"
                >
                    <svg viewBox="0 0 24 24" width={17} height={17} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                        <rect x="3.5" y="5" width="17" height="14" rx="2" />
                        <circle cx="9" cy="10" r="1.6" />
                        <path d="m20.5 16-5-5-8 8" />
                    </svg>
                    {place.photos.length ? `Photos (${place.photos.length})` : "Add photos"}
                </button>
                <button
                    type="button"
                    onClick={() => onOpen("send")}
                    className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-line bg-surface text-sm text-body"
                >
                    <svg viewBox="0 0 24 24" width={17} height={17} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                        <circle cx="9" cy="8" r="3.2" />
                        <path d="M3.5 19a5.5 5.5 0 0 1 11 0" />
                        <path d="M17 8v6M14 11h6" />
                    </svg>
                    {place.sharedWith.length ? `Friends (${place.sharedWith.length})` : "Send to friend"}
                </button>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-line pt-3">
                <span className="font-mono text-2xs uppercase tracking-[0.12em] text-muted">Send to</span>
                <ShareLocation
                    coords={{ lat: place.lat, lng: place.lng, accuracy: place.accuracyM ?? undefined }}
                    address={place.address}
                    place={{ name: place.name, landmark: place.landmark, shareUrl: link }}
                />
            </div>

            <div className="mt-3 rounded-xl border border-line bg-surface p-3">
                {link ? (
                    <>
                        <p className="text-[13px] text-muted">
                            Public link — anyone with it can open this pin
                            {place.photos.length
                                ? place.photosPublic
                                    ? " and see the photos."
                                    : ". Photos stay hidden."
                                : "."}
                        </p>
                        <div className="mt-2 flex items-center gap-2">
                            <p className="min-w-0 flex-1 truncate font-mono text-[12px] text-body">{link}</p>
                            <CopyButton value={link} />
                        </div>
                        <button
                            type="button"
                            disabled={busy}
                            onClick={() => void run(async () => onChange(await unsharePlace(place.id)))}
                            className="mt-2 text-[13px] text-danger disabled:opacity-60"
                        >
                            Stop sharing link
                        </button>
                    </>
                ) : (
                    <div className="flex items-center justify-between gap-3">
                        <p className="text-[13px] text-muted">Private — only you can see it.</p>
                        <button
                            type="button"
                            disabled={busy}
                            onClick={() => void run(async () => onChange(await sharePlace(place.id)))}
                            className="shrink-0 rounded-lg border border-brand-500/60 px-3 py-1.5 text-[13px] font-semibold text-brand-ink disabled:opacity-60"
                        >
                            Create share link
                        </button>
                    </div>
                )}
            </div>

            <div className="mt-3 flex items-center gap-2">
                <a
                    href={directionsUrl(place.lat, place.lng)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-10 flex-1 items-center justify-center rounded-xl bg-brand-600 text-sm font-semibold text-white"
                >
                    Directions
                </a>
                <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                        if (!window.confirm(`Delete “${place.name}”?`)) return;
                        void run(async () => {
                            await deletePlace(place.id);
                            onDelete(place.id);
                        });
                    }}
                    className="inline-flex h-10 items-center justify-center rounded-xl border border-line px-4 text-sm text-danger disabled:opacity-60"
                >
                    Delete
                </button>
            </div>

            {error ? <p role="alert" className="mt-2 text-sm text-danger">{error}</p> : null}
        </li>
    );
}

export function PlacesApp() {
    const { user, loading } = useAuth();
    const [places, setPlaces] = useState<SavedPlace[] | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [sheet, setSheet] = useState<PlaceSheet | null>(null);
    const [tab, setTab] = useState<"mine" | "shared">("mine");
    const unseen = useInboxUnseen();
    const sheetPlace = sheet ? places?.find((p) => p.id === sheet.id) ?? null : null;

    const load = useCallback(async () => {
        try {
            setPlaces(await listPlaces());
            setError(null);
        } catch (err) {
            setError(err instanceof Error ? err.message : "Could not load places.");
        }
    }, []);

    useEffect(() => {
        if (!user) return;
        let alive = true;
        listPlaces()
            .then((list) => alive && setPlaces(list))
            .catch((err) => alive && setError(err instanceof Error ? err.message : "Could not load places."));
        return () => {
            alive = false;
        };
    }, [user]);

    const replace = (p: SavedPlace) =>
        setPlaces((list) => (list ? list.map((x) => (x.id === p.id ? p : x)) : list));

    return (
        <div className="flex min-h-full flex-1 flex-col">
            <main className="shell flex flex-1 flex-col gap-4 px-3 py-5 sm:px-6 sm:py-8 xl:px-10">
                <header className="flex items-end justify-between gap-3">
                    <div className="min-w-0">
                        <p className="font-mono text-2xs uppercase tracking-[0.16em] text-muted">Your places</p>
                        <h1 className="mt-1 font-display text-2xl leading-tight text-body sm:text-3xl">Saved places</h1>
                        <p className="mt-1 max-w-prose text-[14px] text-muted">
                            Home, school, work — the exact pin with your own landmark, ready to share.
                        </p>
                    </div>
                    {user ? (
                        <Link
                            href="/get-location"
                            className="inline-flex h-10 shrink-0 items-center rounded-xl bg-brand-600 px-3.5 text-sm font-semibold text-white"
                        >
                            + Add
                        </Link>
                    ) : null}
                </header>

                {loading ? (
                    <p className="py-10 text-center text-sm text-muted">Loading…</p>
                ) : !user ? (
                    <section className="rounded-card border border-line bg-elev p-5 text-center sm:p-8">
                        <p className="font-display text-xl text-body">Log in to save places</p>
                        <p className="mx-auto mt-2 max-w-md text-[15px] text-muted">
                            When the map can&apos;t find your home or school by name, save the exact
                            pin with your own landmark and share it in one tap.
                        </p>
                        <Link
                            href="/login?next=/places"
                            className="mt-5 inline-flex h-12 items-center justify-center rounded-xl bg-brand-600 px-6 text-[15px] font-semibold text-white"
                        >
                            Log in with Google
                        </Link>
                    </section>
                ) : (
                <>
                <div role="tablist" aria-label="Saved places" className="grid grid-cols-2 gap-1 rounded-xl border border-line bg-surface p-1">
                    {(
                        [
                            ["mine", "My places"],
                            ["shared", "Shared with me"],
                        ] as const
                    ).map(([id, label]) => (
                        <button
                            key={id}
                            type="button"
                            role="tab"
                            aria-selected={tab === id}
                            onClick={() => setTab(id)}
                            className={`inline-flex h-10 items-center justify-center gap-2 rounded-lg text-sm font-medium transition-colors ${
                                tab === id ? "bg-elev text-body shadow-sm" : "text-muted"
                            }`}
                        >
                            {label}
                            {id === "shared" && unseen > 0 ? (
                                <span className="min-w-5 rounded-full bg-brand-600 px-1.5 text-[11px] leading-5 font-semibold text-white">
                                    {unseen}
                                </span>
                            ) : null}
                        </button>
                    ))}
                </div>
                <PlacesTopAd />
                {tab === "shared" ? (
                    <SharedWithMe />
                ) : error ? (
                    <section className="rounded-card border border-danger/30 bg-danger/10 p-4 text-sm text-danger">
                        {error}{" "}
                        <button type="button" onClick={() => void load()} className="underline">
                            Retry
                        </button>
                    </section>
                ) : places === null ? (
                    <p className="py-10 text-center text-sm text-muted">Loading your places…</p>
                ) : places.length === 0 ? (
                    <section className="rounded-card border border-line bg-elev p-5 text-center sm:p-8">
                        <p className="font-display text-xl text-body">No saved places yet</p>
                        <p className="mx-auto mt-2 max-w-md text-[15px] text-muted">
                            Find your location, then tap <span className="text-body">“Save this place with a landmark”</span>.
                        </p>
                        <Link
                            href="/get-location"
                            className="mt-5 inline-flex h-12 items-center justify-center rounded-xl bg-brand-600 px-6 text-[15px] font-semibold text-white"
                        >
                            Find my location
                        </Link>
                    </section>
                ) : (
                    <ul className="grid gap-3 sm:gap-4 lg:grid-cols-2">
                        <WithFeedAds
                            items={places}
                            getKey={(p) => p.id}
                            render={(p) => (
                                <PlaceCard
                                    place={p}
                                    onChange={replace}
                                    onOpen={(kind) => setSheet({ kind, id: p.id })}
                                    onDelete={(id) =>
                                        setPlaces((list) => (list ? list.filter((x) => x.id !== id) : list))
                                    }
                                />
                            )}
                        />
                    </ul>
                )}
                </>
                )}
            </main>
            <SiteFooter />

            {sheet?.kind === "edit" && sheetPlace ? (
                <EditPlaceSheet
                    place={sheetPlace}
                    onClose={() => setSheet(null)}
                    onSaved={(p) => {
                        replace(p);
                        setSheet(null);
                    }}
                />
            ) : null}
            {sheet?.kind === "photos" && sheetPlace ? (
                <PlacePhotosSheet place={sheetPlace} onChange={replace} onClose={() => setSheet(null)} />
            ) : null}
            {sheet?.kind === "send" && sheetPlace ? (
                <SendPlaceSheet place={sheetPlace} onChange={replace} onClose={() => setSheet(null)} />
            ) : null}
        </div>
    );
}
