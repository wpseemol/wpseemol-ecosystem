"use client";

import { useState } from "react";
import { CopyButton } from "./copy-button";
import { ShareLocation } from "./share-location";
import { Sheet } from "./sheet";
import {
  sharePlace,
  unsharePlace,
  updatePlace,
  type SavedPlace,
} from "@/lib/places";
import { locateSiteUrl } from "@/lib/site";

function publicLink(slug: string) {
  return `${locateSiteUrl()}/p/${slug}`;
}

/** Share apps + public link controls for one place. */
export function PlaceShareSheet({
  place,
  onChange,
  onClose,
}: {
  place: SavedPlace;
  onChange: (p: SavedPlace) => void;
  onClose: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const link = place.shareSlug ? publicLink(place.shareSlug) : null;
  const cover = place.photos[0];
  const photosPublic = place.photosPublic;
  const canSendPhoto = Boolean(cover && photosPublic);
  const [withPhoto, setWithPhoto] = useState(canSendPhoto);
  const sendPhoto = Boolean(canSendPhoto && withPhoto);

  async function run(fn: () => Promise<SavedPlace>) {
    setBusy(true);
    setError(null);
    try {
      onChange(await fn());
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function addPhoto() {
    if (!photosPublic) {
      const ok = await run(() => updatePlace(place.id, { photosPublic: true }));
      if (!ok) return;
    }
    setWithPhoto(true);
  }

  return (
    <Sheet
      title={`Share “${place.name}”`}
      description="Send it in a chat app. A public link is optional."
      onClose={onClose}
    >
      <div className="flex flex-col gap-4">
        {cover ? (
          <div className="flex items-center gap-3 rounded-xl border border-line bg-surface p-2.5">
            {sendPhoto ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={cover.url}
                alt=""
                className="h-14 w-18 shrink-0 rounded-lg object-cover"
              />
            ) : (
              <span className="grid h-14 w-18 shrink-0 place-items-center rounded-lg border border-dashed border-line text-muted">
                Photo
              </span>
            )}
            <div className="min-w-0 flex-1">
              <p className="text-[14px] font-medium text-body">
                {sendPhoto ? "Photo included" : "Photo not included"}
              </p>
              <p className="text-[12px] text-body/80">
                {sendPhoto
                  ? "Sent with WhatsApp, Messenger, and other chats."
                  : photosPublic
                    ? "Only the pin and address are sent."
                    : "Photos are private. Make them public to send the image — a place link is not required."}
              </p>
            </div>
            {sendPhoto ? (
              <button
                type="button"
                onClick={() => setWithPhoto(false)}
                className="shrink-0 rounded-lg border border-line px-3 py-1.5 text-[13px] text-body hover:border-danger hover:text-danger"
              >
                Remove
              </button>
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={() => void addPhoto()}
                className="shrink-0 rounded-lg border border-brand-500/60 px-3 py-1.5 text-[13px] font-semibold text-brand-ink disabled:opacity-60"
              >
                {photosPublic ? "Add photo" : "Make public"}
              </button>
            )}
          </div>
        ) : null}

        <div className="rounded-xl border border-line bg-surface p-3">
          <p className="text-[13px] font-medium text-body">Public link</p>
          {link ? (
            <>
              <p className="mt-1 text-[13px] leading-snug text-body">
                Anyone with this link can open the pin
                {place.photos.length
                  ? photosPublic
                    ? " and see the photos."
                    : ". Photos stay hidden."
                  : " and get directions."}
              </p>
              <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center">
                <p className="min-w-0 flex-1 truncate rounded-lg border border-line bg-elev px-2.5 py-2 font-mono text-[12px] text-body">
                  {link}
                </p>
                <div className="flex gap-2">
                  <CopyButton value={link} label="Copy link" className="flex-1 sm:flex-none" />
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
                Turn off public link
              </button>
            </>
          ) : (
            <>
              <p className="mt-1 text-[13px] leading-snug text-body">
                This place is private. Create a link only when you want someone
                to open the pin without logging in. Photos can still be sent
                without it.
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
        </div>

        <div>
          <p className="mb-2 text-[13px] font-medium text-body">Send with</p>
          <ShareLocation
            coords={{
              lat: place.lat,
              lng: place.lng,
              accuracy: place.accuracyM ?? undefined,
            }}
            address={place.address}
            place={{
              name: place.name,
              landmark: place.landmark,
              postcode: place.postcode,
              shareUrl: link,
              shareImage: sendPhoto,
              sharePhotoId: sendPhoto && cover ? cover.id : null,
            }}
          />
        </div>

        {error ? (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        ) : null}
      </div>
    </Sheet>
  );
}
