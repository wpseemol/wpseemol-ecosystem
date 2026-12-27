"use client";

import { useState } from "react";
import { PlacePublicLink } from "./place-public-link";
import { ShareLocation } from "./share-location";
import { Sheet } from "./sheet";
import { updatePlace, type SavedPlace } from "@/lib/places";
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

        <PlacePublicLink place={place} onChange={onChange} />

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
