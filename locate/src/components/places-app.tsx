"use client";

import Link from "next/link";
import {
  useCallback,
  useEffect,
  useState,
  useSyncExternalStore,
  type FormEvent,
} from "react";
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
import { NOTICE_NAVIGATE_EVENT } from "./NotificationBell";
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
import {
  checkPlaceFields,
  LIMITS,
  type PlaceFieldErrors,
} from "@/lib/form-validation";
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
      <form
        id="edit-place-form"
        onSubmit={onSubmit}
        noValidate
        className="flex flex-col gap-4"
      >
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
            <span className="mb-1.5 block text-[13px] font-medium">
              Landmark
            </span>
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
              aria-describedby={
                fieldErrors.landmark ? "edit-landmark-error" : undefined
              }
            />
            <FieldError id="edit-landmark-error" error={fieldErrors.landmark} />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[13px] font-medium">
              Address
            </span>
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
              aria-describedby={
                fieldErrors.address ? "edit-address-error" : undefined
              }
            />
            <FieldError id="edit-address-error" error={fieldErrors.address} />
          </label>
        </div>
        {error ? (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        ) : null}
      </form>
    </Sheet>
  );
}

type PlaceSheet = {
  kind: "edit" | "photos" | "send" | "share" | "delete";
  id: string;
};
type PlacesView = "grid" | "list";

const ICONS = {
  share: (
    <>
      <circle cx="6" cy="12" r="2.2" />
      <circle cx="18" cy="6" r="2.2" />
      <circle cx="18" cy="18" r="2.2" />
      <path d="m8 11 8-4M8 13l8 4" />
    </>
  ),
  photos: (
    <>
      <rect x="3.5" y="5" width="17" height="14" rx="2" />
      <circle cx="9" cy="10" r="1.6" />
      <path d="m20.5 16-5-5-8 8" />
    </>
  ),
  send: (
    <>
      <circle cx="9" cy="8" r="3.2" />
      <path d="M3.5 19a5.5 5.5 0 0 1 11 0" />
      <path d="M17 8v6M14 11h6" />
    </>
  ),
  edit: <path d="M4 20h4L19 9a2.1 2.1 0 0 0-4-4L4 16Z" />,
  delete: (
    <>
      <path d="M4.5 7h15M9.5 7V4.5h5V7" />
      <path d="m6.5 7 1 13h9l1-13" />
    </>
  ),
  grid: (
    <>
      <rect x="4" y="4" width="6.5" height="6.5" rx="1.2" />
      <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.2" />
      <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.2" />
      <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.2" />
    </>
  ),
  list: (
    <>
      <rect x="4" y="4.5" width="5" height="5" rx="1" />
      <rect x="4" y="14.5" width="5" height="5" rx="1" />
      <path d="M12 6h8M12 9h5M12 16h8M12 19h5" />
    </>
  ),
};

function Icon({
  name,
  size = 17,
}: {
  name: keyof typeof ICONS;
  size?: number;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {ICONS[name]}
    </svg>
  );
}

function IconAction({
  icon,
  label,
  onClick,
  danger,
  count,
}: {
  icon: keyof typeof ICONS;
  label: string;
  onClick: () => void;
  danger?: boolean;
  count?: number;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className={`relative grid h-9 w-8 shrink-0 place-items-center min-[360px]:w-9 rounded-lg border border-line bg-surface transition-colors hover:border-brand-500 ${
        danger ? "text-danger hover:border-danger" : "text-body"
      }`}
    >
      <Icon name={icon} />
      {count ? (
        <span className="absolute -top-1.5 -right-1.5 min-w-4 rounded-full bg-brand-600 px-1 text-[10px] leading-4 font-semibold text-white">
          {count}
        </span>
      ) : null}
    </button>
  );
}

function VisibilityBadge({ place }: { place: SavedPlace }) {
  const shared = Boolean(place.shareSlug);
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-2xs font-medium ${
        shared
          ? "border-brand-500/40 bg-brand-500/10 text-brand-ink"
          : "border-line text-muted"
      }`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${shared ? "bg-brand-500" : "bg-muted"}`}
      />
      {shared ? "Public link" : "Private"}
    </span>
  );
}

/** Compact saved-place card — `grid` (3 per row on desktop) or `list` row. */
function PlaceCard({
  place,
  view,
  onOpen,
}: {
  place: SavedPlace;
  view: PlacesView;
  onOpen: (kind: PlaceSheet["kind"]) => void;
}) {
  const list = view === "list";
  const coverSize = list
    ? "h-16 w-20 shrink-0 sm:h-18 sm:w-24"
    : "aspect-2/1 w-full";
  const cover = place.photos.length ? (
    <PhotoGallery
      photos={place.photos}
      title={place.name}
      variant="cover"
      className={coverSize}
    />
  ) : (
    <button
      type="button"
      onClick={() => onOpen("photos")}
      aria-label="Add a photo"
      className={`flex flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-line bg-brand-500/5 text-brand-ink transition-colors hover:border-brand-500 ${coverSize}`}
    >
      <CategoryIcon category={place.category} />
      {list ? null : (
        <span className="text-[12px] font-medium text-body">Add a photo</span>
      )}
    </button>
  );

  const actions = (
    <div className="flex min-w-0 items-center gap-1 min-[380px]:gap-1.5">
      <a
        href={directionsUrl(place.lat, place.lng)}
        target="_blank"
        rel="noopener noreferrer"
        className={`inline-flex h-9 min-w-0 flex-1 items-center justify-center truncate rounded-lg bg-brand-600 px-2.5 text-[13px] font-semibold text-white hover:bg-brand-500 ${
          list ? "sm:flex-none sm:px-3" : ""
        }`}
      >
        Directions
      </a>
      <IconAction icon="share" label="Share" onClick={() => onOpen("share")} />
      <IconAction
        icon="photos"
        label={
          place.photos.length ? `Photos (${place.photos.length})` : "Add photos"
        }
        count={place.photos.length}
        onClick={() => onOpen("photos")}
      />
      <IconAction
        icon="send"
        label={
          place.sharedWith.length
            ? `Friends (${place.sharedWith.length})`
            : "Send to friend"
        }
        count={place.sharedWith.length}
        onClick={() => onOpen("send")}
      />
      <IconAction icon="edit" label="Edit" onClick={() => onOpen("edit")} />
      <IconAction
        icon="delete"
        label="Delete"
        danger
        onClick={() => onOpen("delete")}
      />
    </div>
  );

  const details = (
    <div className="min-w-0 flex-1">
      <div className="flex items-center gap-2">
        <span className="shrink-0 text-brand-ink">
          <CategoryIcon category={place.category} />
        </span>
        <h2 className="truncate font-display text-[16px] leading-tight text-body">
          {place.name}
        </h2>
      </div>
      {place.landmark ? (
        <p className="mt-1 line-clamp-1 text-[13px] text-body">
          {place.landmark}
        </p>
      ) : null}
      <p className="mt-0.5 line-clamp-1 text-[12px] text-muted">
        {place.address || `${place.lat.toFixed(6)}, ${place.lng.toFixed(6)}`}
      </p>
      <div className="mt-1.5">
        <VisibilityBadge place={place} />
      </div>
    </div>
  );

  if (list) {
    return (
      <li className="flex min-w-0 flex-col gap-3 rounded-card border border-line bg-elev p-3 sm:flex-row sm:items-center">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          {cover}
          {details}
        </div>
        {actions}
      </li>
    );
  }

  return (
    <li className="flex min-w-0 flex-col gap-3 rounded-card border border-line bg-elev p-3">
      {cover}
      {details}
      <div className="mt-auto">{actions}</div>
    </li>
  );
}

/** Share apps + public link controls for one place. */
function PlaceShareSheet({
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
  const cover = place.photosPublic ? place.photos[0] : undefined;
  const [withPhoto, setWithPhoto] = useState(Boolean(cover && link));
  const sendPhoto = Boolean(cover && link && withPhoto);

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
    if (!link && !(await run(() => sharePlace(place.id)))) return;
    setWithPhoto(true);
  }

  return (
    <Sheet
      title={`Share “${place.name}”`}
      description="Send it in a chat app, or turn on a public link."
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
                <Icon name="photos" size={20} />
              </span>
            )}
            <div className="min-w-0 flex-1">
              <p className="text-[14px] font-medium text-body">
                {sendPhoto ? "Photo included" : "Photo not included"}
              </p>
              <p className="text-[12px] text-body/80">
                {sendPhoto
                  ? "Shows in the chat preview and is attached on phones."
                  : link
                    ? "Only the pin and address are sent."
                    : "Adding it turns on the public link so the photo can show."}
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
                Add photo
              </button>
            )}
          </div>
        ) : null}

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
              // A /p link previews the cover photo, so without the photo send the short /at link.
              shareUrl: cover && !sendPhoto ? null : link,
              shareImage: sendPhoto,
            }}
          />
        </div>

        <div className="rounded-xl border border-line bg-surface p-3">
          {link ? (
            <>
              <p className="text-[13px] text-body">
                Public link — anyone with it can open this pin
                {place.photos.length
                  ? place.photosPublic
                    ? " and see the photos."
                    : ". Photos stay hidden."
                  : "."}
              </p>
              <div className="mt-2 flex items-center gap-2">
                <p className="min-w-0 flex-1 truncate font-mono text-[12px] text-body">
                  {link}
                </p>
                <CopyButton value={link} />
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => void run(() => unsharePlace(place.id))}
                className="mt-3 rounded-lg border border-danger/50 px-3 py-1.5 text-[13px] text-danger disabled:opacity-60"
              >
                Stop sharing link
              </button>
            </>
          ) : (
            <div className="flex items-center justify-between gap-3">
              <p className="text-[13px] text-body">
                Private — only you can see it.
              </p>
              <button
                type="button"
                disabled={busy}
                onClick={() => void run(() => sharePlace(place.id))}
                className="shrink-0 rounded-lg border border-brand-500/60 px-3 py-1.5 text-[13px] font-semibold text-brand-ink disabled:opacity-60"
              >
                Create share link
              </button>
            </div>
          )}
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

function DeletePlaceSheet({
  place,
  onDeleted,
  onClose,
}: {
  place: SavedPlace;
  onDeleted: (id: string) => void;
  onClose: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function confirmDelete() {
    setBusy(true);
    setError(null);
    try {
      await deletePlace(place.id);
      onDeleted(place.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete.");
      setBusy(false);
    }
  }

  return (
    <Sheet
      title={`Delete “${place.name}”?`}
      description="The pin and its photos are removed and its links stop working. This can't be undone."
      onClose={onClose}
      footer={
        <div className="flex w-full gap-2">
          <button
            type="button"
            onClick={onClose}
            className="h-11 flex-1 rounded-xl border border-line bg-surface px-4 text-[14px] whitespace-nowrap text-body hover:border-brand-500"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void confirmDelete()}
            className="h-11 flex-1 rounded-xl bg-danger px-4 text-[14px] font-semibold whitespace-nowrap text-white disabled:opacity-70"
          >
            {busy ? "Deleting…" : "Delete place"}
          </button>
        </div>
      }
    >
      {error ? (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : (
        <p className="text-[14px] text-body">
          {place.address || `${place.lat.toFixed(6)}, ${place.lng.toFixed(6)}`}
        </p>
      )}
    </Sheet>
  );
}

const VIEW_KEY = "locate-places-view";
const viewListeners = new Set<() => void>();

function usePlacesView(): [PlacesView, (v: PlacesView) => void] {
  const view = useSyncExternalStore<PlacesView>(
    (cb) => {
      viewListeners.add(cb);
      return () => viewListeners.delete(cb);
    },
    () => (localStorage.getItem(VIEW_KEY) === "list" ? "list" : "grid"),
    () => "grid",
  );
  const setView = (v: PlacesView) => {
    localStorage.setItem(VIEW_KEY, v);
    viewListeners.forEach((cb) => cb());
  };
  return [view, setView];
}

function ViewToggle({
  view,
  onChange,
}: {
  view: PlacesView;
  onChange: (v: PlacesView) => void;
}) {
  return (
    <div
      role="radiogroup"
      aria-label="View"
      className="flex gap-1 rounded-xl border border-line bg-surface p-1"
    >
      {(["grid", "list"] as const).map((v) => (
        <button
          key={v}
          type="button"
          role="radio"
          aria-checked={view === v}
          onClick={() => onChange(v)}
          className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[13px] font-medium transition-colors ${
            view === v
              ? "bg-elev text-body shadow-sm"
              : "text-muted hover:text-body"
          }`}
        >
          <Icon name={v} size={16} />
          {v === "grid" ? "Grid" : "List"}
        </button>
      ))}
    </div>
  );
}

export function PlacesApp() {
  const { user, loading } = useAuth();
  const [places, setPlaces] = useState<SavedPlace[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sheet, setSheet] = useState<PlaceSheet | null>(null);
  const [tab, setTab] = useState<"mine" | "shared">("mine");
  const [view, setView] = usePlacesView();
  const unseen = useInboxUnseen();
  const sheetPlace = sheet
    ? (places?.find((p) => p.id === sheet.id) ?? null)
    : null;

  useEffect(() => {
    const wantsShared = (href: string) => {
      const url = new URL(href, window.location.origin);
      return url.pathname === "/places" && url.searchParams.get("tab") === "shared";
    };
    const first = window.setTimeout(() => {
      if (wantsShared(window.location.href)) setTab("shared");
    }, 0);
    const onNotice = (e: Event) => {
      if (wantsShared((e as CustomEvent<string>).detail)) setTab("shared");
    };
    window.addEventListener(NOTICE_NAVIGATE_EVENT, onNotice);
    return () => {
      window.clearTimeout(first);
      window.removeEventListener(NOTICE_NAVIGATE_EVENT, onNotice);
    };
  }, []);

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
      .catch(
        (err) =>
          alive &&
          setError(
            err instanceof Error ? err.message : "Could not load places.",
          ),
      );
    return () => {
      alive = false;
    };
  }, [user]);

  const replace = (p: SavedPlace) =>
    setPlaces((list) =>
      list ? list.map((x) => (x.id === p.id ? p : x)) : list,
    );

  return (
    <div className="flex min-h-full flex-1 flex-col">
      <main className="shell flex flex-1 flex-col gap-4 py-5 sm:py-8">
        <header className="flex items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="font-mono text-2xs uppercase tracking-[0.16em] text-muted">
              Your places
            </p>
            <h1 className="mt-1 font-display text-2xl leading-tight text-body sm:text-3xl">
              Saved places
            </h1>
            <p className="mt-1 max-w-prose text-[14px] text-muted">
              Home, school, work — the exact pin with your own landmark, ready
              to share.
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
            <p className="font-display text-xl text-body">
              Log in to save places
            </p>
            <p className="mx-auto mt-2 max-w-md text-[15px] text-muted">
              When the map can&apos;t find your home or school by name, save the
              exact pin with your own landmark and share it in one tap.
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
            <div
              role="tablist"
              aria-label="Saved places"
              className="grid grid-cols-2 gap-1 rounded-xl border border-line bg-surface p-1"
            >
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
                    <span className="min-w-5 rounded-full bg-brand-600 px-1.5 text-2xs leading-5 font-semibold text-white">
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
                <button
                  type="button"
                  onClick={() => void load()}
                  className="underline"
                >
                  Retry
                </button>
              </section>
            ) : places === null ? (
              <p className="py-10 text-center text-sm text-muted">
                Loading your places…
              </p>
            ) : places.length === 0 ? (
              <section className="rounded-card border border-line bg-elev p-5 text-center sm:p-8">
                <p className="font-display text-xl text-body">
                  No saved places yet
                </p>
                <p className="mx-auto mt-2 max-w-md text-[15px] text-muted">
                  Find your location, then tap{" "}
                  <span className="text-body">
                    “Save this place with a landmark”
                  </span>
                  .
                </p>
                <Link
                  href="/get-location"
                  className="mt-5 inline-flex h-12 items-center justify-center rounded-xl bg-brand-600 px-6 text-[15px] font-semibold text-white"
                >
                  Find my location
                </Link>
              </section>
            ) : (
              <>
                <div className="flex items-center justify-between gap-3">
                  <p className="text-[13px] text-muted">
                    {places.length} saved place{places.length === 1 ? "" : "s"}
                  </p>
                  <ViewToggle view={view} onChange={setView} />
                </div>
                <ul
                  className={
                    view === "list"
                      ? "flex flex-col gap-2.5"
                      : "grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3"
                  }
                >
                  <WithFeedAds
                    items={places}
                    every={6}
                    getKey={(p) => p.id}
                    render={(p) => (
                      <PlaceCard
                        place={p}
                        view={view}
                        onOpen={(kind) => setSheet({ kind, id: p.id })}
                      />
                    )}
                  />
                </ul>
              </>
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
      {sheet?.kind === "share" && sheetPlace ? (
        <PlaceShareSheet
          place={sheetPlace}
          onChange={replace}
          onClose={() => setSheet(null)}
        />
      ) : null}
      {sheet?.kind === "delete" && sheetPlace ? (
        <DeletePlaceSheet
          place={sheetPlace}
          onClose={() => setSheet(null)}
          onDeleted={(id) => {
            setSheet(null);
            setPlaces((list) =>
              list ? list.filter((x) => x.id !== id) : list,
            );
          }}
        />
      ) : null}
      {sheet?.kind === "photos" && sheetPlace ? (
        <PlacePhotosSheet
          place={sheetPlace}
          onChange={replace}
          onClose={() => setSheet(null)}
        />
      ) : null}
      {sheet?.kind === "send" && sheetPlace ? (
        <SendPlaceSheet
          place={sheetPlace}
          onChange={replace}
          onClose={() => setSheet(null)}
        />
      ) : null}
    </div>
  );
}
