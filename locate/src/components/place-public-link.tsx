"use client";

import { useState } from "react";
import { CopyButton } from "./copy-button";
import { sharePlace, unsharePlace, type SavedPlace } from "@/lib/places";
import { locateSiteUrl } from "@/lib/site";

function publicLink(slug: string) {
  return `${locateSiteUrl()}/p/${slug}`;
}

/** Create, copy, open, or turn off a saved place's public link. */
export function PlacePublicLink({
  place,
  onChange,
}: {
  place: SavedPlace;
  onChange: (p: SavedPlace) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const link = place.shareSlug ? publicLink(place.shareSlug) : null;

  async function run(fn: () => Promise<SavedPlace>) {
    setBusy(true);
    setError(null);
    try {
      onChange(await fn());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-xl border border-line bg-surface p-3">
      <p className="text-[13px] font-medium text-body">Public link</p>
      {link ? (
        <>
          <p className="mt-1 text-[13px] leading-snug text-body">
            Anyone with this link can open the pin
            {place.photos.length
              ? place.photosPublic
                ? " and see the photos."
                : ". Photos stay hidden."
              : " and get directions."}
          </p>
          <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center">
            <p className="min-w-0 flex-1 truncate rounded-lg border border-line bg-elev px-2.5 py-2 font-mono text-[12px] text-body">
              {link}
            </p>
            <div className="flex gap-2">
              <CopyButton
                value={link}
                label="Copy link"
                className="flex-1 sm:flex-none"
              />
              <a
                href={link}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-11 flex-1 items-center justify-center rounded-xl border border-line bg-elev px-3 text-[13px] font-medium text-body sm:h-9 sm:flex-none"
              >
                Open
              </a>
            </div>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => void run(() => unsharePlace(place.id))}
            className="mt-3 h-10 w-full rounded-lg border border-danger/50 px-3 text-[13px] text-danger disabled:opacity-60 sm:w-auto"
          >
            {busy ? "Turning off…" : "Turn off public link"}
          </button>
        </>
      ) : (
        <>
          <p className="mt-1 text-[13px] leading-snug text-body">
            This place is private. Create a link only when you want someone to
            open the pin without logging in.
          </p>
          <button
            type="button"
            disabled={busy}
            onClick={() => void run(() => sharePlace(place.id))}
            className="mt-3 inline-flex h-12 w-full items-center justify-center rounded-xl bg-brand-600 px-4 text-[15px] font-semibold text-white disabled:opacity-60"
          >
            {busy ? "Creating link…" : "Create public link"}
          </button>
        </>
      )}
      {error ? (
        <p role="alert" className="mt-2 text-sm text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
