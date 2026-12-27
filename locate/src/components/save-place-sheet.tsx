"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useAuth } from "./AuthProvider";
import type { SavedImageMeta } from "./ImageSaveForWebModal";
import { PhotoVisibilityChoice } from "./photo-visibility-choice";
import { PlacePhotosEditor } from "./place-photos-editor";
import { PlaceShareSheet } from "./place-share-sheet";
import { FieldError } from "./field-error";
import { Sheet } from "./sheet";
import {
  checkPlaceFields,
  LIMITS,
  postcodeFromCheckout,
  type PlaceFieldErrors,
} from "@/lib/form-validation";
import { uploadPlacePhoto } from "@/lib/place-photos";
import {
  createPlace,
  PLACE_CATEGORIES,
  type PlaceCategory,
  type SavedPlace,
} from "@/lib/places";
import type { Coords } from "@/lib/types";

type PendingPhoto = {
  key: string;
  url: string;
  file: File;
  meta: SavedImageMeta;
};

type Props = {
  coords: Coords;
  address?: string | null;
  /** Full checkout “Copy all” block — kept with the saved pin. */
  checkoutCopy?: string | null;
  postcode?: string | null;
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
export function SavePlaceSheet({
  coords,
  address,
  checkoutCopy,
  postcode,
  onClose,
  onSaved,
}: Props) {
  const { user, loading } = useAuth();
  const [category, setCategory] = useState<PlaceCategory>("home");
  const [name, setName] = useState("Home");
  const [landmark, setLandmark] = useState("");
  const initialCopy = (checkoutCopy || address || "").trim();
  const [addr, setAddr] = useState(initialCopy);
  const [pinPostcode, setPinPostcode] = useState(
    (postcode || postcodeFromCheckout(initialCopy) || "").trim(),
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<PlaceFieldErrors>({});
  const [saved, setSaved] = useState<SavedPlace | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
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
    setPhotos((list) => [
      ...list,
      { key, file, meta, url: URL.createObjectURL(file) },
    ]);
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
    const checked = checkPlaceFields({
      name,
      landmark,
      address: addr,
      postcode: pinPostcode,
    });
    setFieldErrors(checked.errors);
    if (!checked.ok) return;
    setSaving(true);
    setError(null);
    let place: SavedPlace;
    try {
      place = await createPlace({
        name: checked.values.name,
        category,
        landmark: checked.values.landmark,
        address: checked.values.address,
        postcode: checked.values.postcode,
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
        place = await uploadPlacePhoto(
          place.id,
          p.file,
          p.meta,
          ({ loaded, total }) => {
            const pct = total > 0 ? Math.round((loaded / total) * 100) : 0;
            setProgress(
              pct >= 100 ? `${label} · saving…` : `${label} · ${pct}%`,
            );
            setPhotoPct((m) => ({ ...m, [p.key]: pct }));
          },
        );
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
        <p className="py-6 text-center text-sm text-muted">
          Checking your account…
        </p>
      </Sheet>
    );
  }

  if (!user) {
    return (
      <Sheet title="Save this place" onClose={onClose}>
        <p className="text-[15px] text-muted">
          Map not showing your home or school name correctly? Save the exact pin
          with your own landmark — then share it any time.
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

  if (saved && shareOpen) {
    return (
      <PlaceShareSheet
        place={saved}
        onChange={setSaved}
        onClose={() => setShareOpen(false)}
      />
    );
  }

  if (saved) {
    return (
      <Sheet title="Place saved" onClose={onClose}>
        <p className="text-[15px] text-body">
          <span className="font-semibold">{saved.name}</span> is in your saved
          places, with the same checkout details you just copied.
        </p>
        {saved.postcode ? (
          <p className="mt-2 rounded-xl border border-brand-500/40 bg-brand-500/10 px-3 py-2 text-[15px] text-body">
            Postcode{" "}
            <span className="font-mono text-lg font-semibold tracking-wide">
              {saved.postcode}
            </span>
          </p>
        ) : null}
        {saved.landmark ? (
          <p className="mt-1 text-sm text-muted">Landmark: {saved.landmark}</p>
        ) : null}
        {saved.photos.length ? (
          <div className="mt-3 grid grid-cols-3 gap-2">
            {saved.photos.slice(0, 3).map((p) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={p.id}
                src={p.url}
                alt=""
                className="aspect-4/3 w-full rounded-lg object-cover"
              />
            ))}
          </div>
        ) : null}
        {photoError ? (
          <p className="mt-2 text-sm text-danger">{photoError}</p>
        ) : null}
        <button
          type="button"
          onClick={() => setShareOpen(true)}
          className="mt-5 inline-flex h-12 w-full items-center justify-center rounded-xl bg-brand-600 text-[15px] font-semibold text-white"
        >
          Share — chat apps or public link
        </button>
        <Link
          href="/places"
          className="mt-2 inline-flex h-12 w-full items-center justify-center rounded-xl border border-line bg-surface text-[15px] font-medium text-body"
        >
          View saved places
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
    <Sheet
      title="Save this place"
      description="Keeps the pin, landmark, photos and the same checkout copy."
      size="lg"
      onClose={onClose}
      footer={
        <button
          type="submit"
          form="save-place-form"
          disabled={saving}
          className="h-12 w-full rounded-xl bg-brand-600 text-[15px] font-semibold text-white shadow-[0_10px_30px_-12px] shadow-brand-600/70 transition-[opacity,transform] hover:bg-brand-500 active:scale-[0.99] disabled:opacity-70"
        >
          {progress ?? (saving ? "Saving…" : "Save place")}
        </button>
      }
    >
      <form
        id="save-place-form"
        noValidate
        onSubmit={onSubmit}
        className="flex flex-col gap-4"
      >
        <div>
          <span className={LABEL}>Type</span>
          <div
            className="flex flex-wrap gap-2"
            role="radiogroup"
            aria-label="Place type"
          >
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
                    : "border-line bg-surface text-body hover:border-brand-500"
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
            onChange={(e) => {
              setName(e.target.value);
              setFieldErrors((f) => ({ ...f, name: undefined }));
            }}
            maxLength={LIMITS.placeName}
            placeholder="e.g. My home, Rahim's school"
            className={`${INPUT} ${fieldErrors.name ? "border-danger" : ""}`}
            aria-invalid={Boolean(fieldErrors.name)}
            aria-describedby={fieldErrors.name ? "save-name-error" : undefined}
            required
          />
          <FieldError id="save-name-error" error={fieldErrors.name} />
        </label>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className={LABEL}>
              Landmark{" "}
              <span className="font-normal text-muted">
                (helps people find you)
              </span>
            </span>
            <textarea
              value={landmark}
              onChange={(e) => {
                setLandmark(e.target.value);
                setFieldErrors((f) => ({ ...f, landmark: undefined }));
              }}
              maxLength={LIMITS.landmark}
              rows={3}
              placeholder="e.g. Blue gate, opposite Sonadanga mosque, 3rd floor"
              className={`${INPUT} resize-none ${fieldErrors.landmark ? "border-danger" : ""}`}
              aria-invalid={Boolean(fieldErrors.landmark)}
              aria-describedby={
                fieldErrors.landmark ? "save-landmark-error" : undefined
              }
            />
            <FieldError id="save-landmark-error" error={fieldErrors.landmark} />
          </label>

          <label className="block">
            <span className={LABEL}>Address</span>
            <textarea
              value={addr}
              onChange={(e) => {
                setAddr(e.target.value);
                setFieldErrors((f) => ({ ...f, address: undefined }));
              }}
              maxLength={LIMITS.address}
              rows={6}
              className={`${INPUT} resize-none font-mono text-[13px] ${fieldErrors.address ? "border-danger" : ""}`}
              aria-invalid={Boolean(fieldErrors.address)}
              aria-describedby={
                fieldErrors.address ? "save-address-error" : undefined
              }
            />
            <p className="mt-1 text-[12px] text-muted">
              Same details as Copy all on the checkout fields.
            </p>
            <FieldError id="save-address-error" error={fieldErrors.address} />
          </label>
        </div>

        <label className="block">
          <span className={LABEL}>Postcode</span>
          <input
            value={pinPostcode}
            onChange={(e) => {
              setPinPostcode(e.target.value);
              setFieldErrors((f) => ({ ...f, postcode: undefined }));
            }}
            maxLength={LIMITS.postcode}
            autoComplete="postal-code"
            placeholder="e.g. 9100"
            className={`${INPUT} font-mono ${fieldErrors.postcode ? "border-danger" : ""}`}
            aria-invalid={Boolean(fieldErrors.postcode)}
            aria-describedby={
              fieldErrors.postcode ? "save-postcode-error" : undefined
            }
          />
          <FieldError id="save-postcode-error" error={fieldErrors.postcode} />
        </label>

        <div>
          <span className={LABEL}>
            Photos{" "}
            <span className="font-normal text-muted">
              (gate, building, street sign)
            </span>
          </span>
          <PlacePhotosEditor
            photos={photos.map((p) => ({
              key: p.key,
              url: p.url,
              progress: photoPct[p.key],
            }))}
            onCropped={addPhoto}
            onRemove={removePhoto}
            onMakeCover={makeCover}
            disabled={saving}
          />
        </div>

        <div>
          <span className={LABEL}>Who can see the photos?</span>
          <PhotoVisibilityChoice
            isPublic={photosPublic}
            onChange={setPhotosPublic}
            disabled={saving}
          />
        </div>

        <p className="font-mono text-[12px] text-muted">
          Pin: {coords.lat.toFixed(6)}, {coords.lng.toFixed(6)}
          {coords.accuracy != null ? ` · ±${Math.round(coords.accuracy)}m` : ""}
        </p>

        {error ? (
          <p
            role="alert"
            className="rounded-xl border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger"
          >
            {error}
          </p>
        ) : null}
      </form>
    </Sheet>
  );
}
