"use client";

import { useCallback, useEffect, useState } from "react";
import { LocationDetailsSheet } from "./location-details-sheet";
import { WithFeedAds } from "./places-ads";
import UserAvatar from "./UserAvatar";
import {
    INBOX_CHANGED_EVENT,
    listInbox,
    markInboxSeen,
    removeFromInbox,
    type InboxShare,
} from "@/lib/place-friends";
import { createPlace } from "@/lib/places";
import { fullShareAddress } from "@/lib/place-copy";
import { directionsUrl } from "@/lib/share";

function timeAgo(iso: string) {
    const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
    if (s < 60) return "just now";
    if (s < 3600) return `${Math.floor(s / 60)}m ago`;
    if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
    if (s < 86400 * 7) return `${Math.floor(s / 86400)}d ago`;
    return new Date(iso).toLocaleDateString();
}

function InboxCard({
    share,
    onRemoved,
}: {
    share: InboxShare;
    onRemoved: (id: string) => void;
}) {
    const p = share.place;
    const [busy, setBusy] = useState(false);
    const [savedCopy, setSavedCopy] = useState(false);
    const [detailsOpen, setDetailsOpen] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const fullAddress = fullShareAddress(p.address);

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
            <div className="flex items-center gap-2.5">
                <UserAvatar src={share.from.image} name={share.from.name} size={34} />
                <p className="min-w-0 flex-1 truncate text-[13px] text-muted">
                    <span className="font-medium text-body">{share.from.name}</span> sent you a place
                    · {timeAgo(share.sentAt)}
                </p>
                {!share.seenAt ? (
                    <span className="rounded-full bg-brand-600 px-2 py-0.5 text-2xs font-semibold text-white">
                        New
                    </span>
                ) : null}
            </div>

            {share.note ? (
                <p className="mt-3 rounded-2xl rounded-tl-sm bg-surface px-3.5 py-2.5 text-[14px] text-body">
                    {share.note}
                </p>
            ) : null}

            {p.photos.length ? (
                <button
                    type="button"
                    onClick={() => setDetailsOpen(true)}
                    aria-label={`Open details for ${p.name}`}
                    className="relative mt-3 block aspect-2/1 w-full cursor-pointer overflow-hidden rounded-xl border border-line bg-surface"
                >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                        src={p.photos[0].url}
                        alt=""
                        className="h-full w-full object-cover"
                    />
                </button>
            ) : null}

            <button
                type="button"
                onClick={() => setDetailsOpen(true)}
                className="mt-3 w-full cursor-pointer text-left"
            >
                <h2 className="font-display text-lg leading-tight text-body">{p.name}</h2>
                {fullAddress ? (
                    <p className="mt-0.5 line-clamp-2 text-[13px] text-muted">{fullAddress}</p>
                ) : null}
            </button>

            <div className="mt-3">
                <a
                    href={directionsUrl(p.lat, p.lng)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-10 w-full items-center justify-center rounded-xl bg-brand-600 text-sm font-semibold text-white"
                >
                    Directions
                </a>
            </div>
            <div className="mt-2 flex items-center gap-2">
                <button
                    type="button"
                    disabled={busy || savedCopy}
                    onClick={() =>
                        void run(async () => {
                            await createPlace({
                                name: p.name,
                                category: p.category,
                                landmark: p.landmark,
                                address: p.address,
                                postcode: p.postcode,
                                lat: p.lat,
                                lng: p.lng,
                                accuracyM: p.accuracyM,
                            });
                            setSavedCopy(true);
                        })
                    }
                    className="inline-flex h-10 flex-1 items-center justify-center rounded-xl border border-brand-500/60 text-sm font-semibold text-brand-ink disabled:opacity-70"
                >
                    {savedCopy ? "Saved to my places ✓" : "Save to my places"}
                </button>
                <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                        if (!window.confirm(`Remove “${p.name}” from your list?`)) return;
                        void run(async () => {
                            await removeFromInbox(share.shareId);
                            onRemoved(share.shareId);
                        });
                    }}
                    className="inline-flex h-10 items-center justify-center rounded-xl border border-line px-3.5 text-sm text-danger disabled:opacity-60"
                >
                    Remove
                </button>
            </div>
            {error ? <p role="alert" className="mt-2 text-sm text-danger">{error}</p> : null}
            {detailsOpen ? (
                <LocationDetailsSheet
                    name={p.name}
                    address={p.address}
                    lat={p.lat}
                    lng={p.lng}
                    photos={p.photos}
                    compact
                    onClose={() => setDetailsOpen(false)}
                />
            ) : null}
        </li>
    );
}

/** Places other wpseemol users sent me. Marks them seen once shown. */
export function SharedWithMe() {
    const [shares, setShares] = useState<InboxShare[] | null>(null);
    const [error, setError] = useState<string | null>(null);

    const load = useCallback(async () => {
        try {
            const data = await listInbox();
            setShares(data.shares);
            setError(null);
            if (data.unseen > 0) await markInboxSeen();
        } catch (err) {
            setError(err instanceof Error ? err.message : "Could not load.");
        }
    }, []);

    useEffect(() => {
        const t = window.setTimeout(() => void load(), 0);
        const onChanged = () => void load();
        window.addEventListener(INBOX_CHANGED_EVENT, onChanged);
        return () => {
            window.clearTimeout(t);
            window.removeEventListener(INBOX_CHANGED_EVENT, onChanged);
        };
    }, [load]);

    if (error) {
        return (
            <section className="rounded-card border border-danger/30 bg-danger/10 p-4 text-sm text-danger">
                {error}{" "}
                <button type="button" onClick={() => void load()} className="underline">
                    Retry
                </button>
            </section>
        );
    }
    if (shares === null) {
        return <p className="py-10 text-center text-sm text-muted">Loading…</p>;
    }
    if (!shares.length) {
        return (
            <section className="rounded-card border border-line bg-elev p-5 text-center sm:p-8">
                <p className="font-display text-xl text-body">Nothing shared with you yet</p>
                <p className="mx-auto mt-2 max-w-md text-[15px] text-muted">
                    When a friend sends you a place from Locate, it shows up here with their
                    landmark — and photos if they allow it.
                </p>
            </section>
        );
    }
    return (
        <ul className="grid gap-3 sm:gap-4 lg:grid-cols-2">
            <WithFeedAds
                items={shares}
                getKey={(s) => s.shareId}
                render={(s) => (
                    <InboxCard
                        share={s}
                        onRemoved={(id) => setShares((list) => (list ? list.filter((x) => x.shareId !== id) : list))}
                    />
                )}
            />
        </ul>
    );
}
