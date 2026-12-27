"use client";

import { formatCoord } from "@/lib/geocode";
import {
  checkoutCopyRows,
  locationCopyAll,
  type CopyableLocation,
} from "@/lib/place-copy";
import { directionsUrl } from "@/lib/share";
import { CopyButton } from "./copy-button";
import { PhotoGallery } from "./photo-gallery";
import { Sheet } from "./sheet";

const ROW =
  "flex items-start gap-3 rounded-xl border border-line bg-surface p-3";
const LABEL =
  "w-24 shrink-0 pt-0.5 font-mono text-2xs uppercase tracking-[0.12em] text-muted";

type Props = CopyableLocation & {
  accuracyM?: number | null;
  photos?: { id: string; url: string }[];
  onClose: () => void;
};

function CopyRow({
  label,
  value,
  mono,
  highlight,
}: {
  label: string;
  value: string;
  mono?: boolean;
  highlight?: boolean;
}) {
  return (
    <div
      className={`${ROW} ${highlight ? "border-brand-500/40 bg-brand-500/10" : ""}`}
    >
      <p className={LABEL}>{label}</p>
      <p
        className={`min-w-0 flex-1 whitespace-pre-wrap text-[14px] text-body ${
          mono ? "font-mono text-[13px]" : ""
        } ${highlight ? "font-mono text-lg font-semibold tracking-wide" : ""}`}
      >
        {value}
      </p>
      <CopyButton value={value} />
    </div>
  );
}

/** Saved place or current pin: tap-through details with one-tap copy. */
export function LocationDetailsSheet({
  name,
  landmark,
  address,
  postcode,
  lat,
  lng,
  accuracyM,
  photos = [],
  onClose,
}: Props) {
  const title = name?.trim() || "Location details";
  const coordsText = `${formatCoord(lat)}, ${formatCoord(lng)}`;
  const copyAll = locationCopyAll({
    name,
    landmark,
    address,
    postcode,
    lat,
    lng,
  });
  const addressRows = address?.trim() ? checkoutCopyRows(address) : [];
  const showCheckoutRows =
    addressRows.length > 1 ||
    (addressRows.length === 1 && addressRows[0].label !== "Address");
  const checkoutHasPostcode = addressRows.some((row) =>
    /post(al)?\s*code|zip/i.test(row.label),
  );

  return (
    <Sheet
      title={title}
      description="Copy any field, or copy everything at once."
      size="md"
      onClose={onClose}
      footer={
        <div className="flex w-full flex-col gap-2 sm:flex-row">
          <CopyButton
            value={copyAll}
            label="Copy all"
            className="h-12 w-full sm:h-12 sm:flex-1"
          />
          <a
            href={directionsUrl(lat, lng)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-12 w-full items-center justify-center rounded-xl bg-brand-600 px-4 text-[15px] font-semibold text-white sm:flex-1"
          >
            Get directions
          </a>
        </div>
      }
    >
      <div className="flex flex-col gap-3">
        {photos.length ? (
          <PhotoGallery
            photos={photos}
            title={title}
            variant="compact"
            className="w-full"
          />
        ) : null}

        {name?.trim() ? <CopyRow label="Name" value={name.trim()} /> : null}
        {landmark?.trim() ? (
          <CopyRow label="Landmark" value={landmark.trim()} />
        ) : null}
        {postcode?.trim() && !checkoutHasPostcode ? (
          <CopyRow label="Postcode" value={postcode.trim()} highlight />
        ) : null}

        {showCheckoutRows
          ? addressRows.map((row) => (
              <CopyRow
                key={`${row.label}-${row.value}`}
                label={row.label}
                value={row.value}
                highlight={/post(al)?\s*code|zip/i.test(row.label)}
              />
            ))
          : address?.trim()
            ? (
                <CopyRow label="Address" value={address.trim()} />
              )
            : null}

        <CopyRow
          label="Lat / long"
          value={
            accuracyM != null
              ? `${coordsText} · ±${Math.round(accuracyM)}m`
              : coordsText
          }
          mono
        />
      </div>
    </Sheet>
  );
}
