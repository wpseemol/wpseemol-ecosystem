"use client";

import { useEffect, useMemo, useState } from "react";
import { formatCoord } from "@/lib/geocode";
import type { AddressParts, Coords, NearbyHint } from "@/lib/types";
import { CopyButton } from "./copy-button";
import { FlairButton } from "./flair-button";

type FieldKey =
  | "formatted"
  | "formattedBn"
  | "houseNumber"
  | "road"
  | "area"
  | "city"
  | "upazila"
  | "district"
  | "state"
  | "postcode"
  | "country"
  | "plusCode"
  | "lat"
  | "lng";

type FieldDef = {
  key: FieldKey;
  label: string;
  hint: string;
  editable: boolean;
};

const FIELD_DEFS: FieldDef[] = [
  {
    key: "formatted",
    label: "Full address (EN)",
    hint: "Main address box — English",
    editable: true,
  },
  {
    key: "formattedBn",
    label: "Full address (BN)",
    hint: "Main address box — Bangla",
    editable: true,
  },
  {
    key: "houseNumber",
    label: "House / building no.",
    hint: "Checkout: house number",
    editable: true,
  },
  {
    key: "road",
    label: "Street / road",
    hint: "Checkout: street name",
    editable: true,
  },
  {
    key: "area",
    label: "Area / neighbourhood",
    hint: "Local name / mohalla — edit if map mouza differs",
    editable: true,
  },
  {
    key: "city",
    label: "City",
    hint: "City / pourashava if any",
    editable: true,
  },
  {
    key: "upazila",
    label: "Upazila",
    hint: "Bangladesh: উপজেলা",
    editable: true,
  },
  {
    key: "district",
    label: "District",
    hint: "জেলা",
    editable: true,
  },
  {
    key: "state",
    label: "Division / state",
    hint: "বিভাগ",
    editable: true,
  },
  {
    key: "postcode",
    label: "Postal code",
    hint: "ZIP / postcode",
    editable: true,
  },
  {
    key: "country",
    label: "Country",
    hint: "Checkout: country",
    editable: true,
  },
  {
    key: "plusCode",
    label: "Plus Code",
    hint: "Google-style area code",
    editable: false,
  },
  {
    key: "lat",
    label: "Latitude",
    hint: "GPS latitude",
    editable: false,
  },
  {
    key: "lng",
    label: "Longitude",
    hint: "GPS longitude",
    editable: false,
  },
];

type EditableMap = Partial<Record<FieldKey, string>>;

export type CheckoutSnapshot = {
  copyAll: string;
  postcode: string;
  formatted: string;
};

type Props = {
  coords: Coords | null;
  address: AddressParts | null;
  loading?: boolean;
  onReload?: () => void;
  onCopyBlockChange?: (block: string) => void;
  onSnapshotChange?: (snapshot: CheckoutSnapshot) => void;
};

function seedFromAddress(
  coords: Coords | null,
  address: AddressParts | null,
): EditableMap {
  return {
    formatted: address?.formatted ?? "",
    formattedBn: address?.formattedBn ?? "",
    houseNumber: address?.houseNumber ?? "",
    road: address?.road ?? "",
    area: address?.area
      ? address.areaBn && address.areaBn !== address.area
        ? `${address.area} (${address.areaBn})`
        : address.area
      : (address?.areaBn ?? ""),
    city: address?.city ?? "",
    upazila: address?.upazila ?? "",
    district: address?.district ?? "",
    state: address?.state ?? "",
    postcode: address?.postcode ?? "",
    country: address?.country ?? "",
    plusCode: address?.plusCode ?? "",
    lat: coords ? formatCoord(coords.lat) : "",
    lng: coords ? formatCoord(coords.lng) : "",
  };
}

function hintLabel(h: NearbyHint): string {
  if (h.nameEn && h.nameEn !== h.name) return `${h.nameEn} · ${h.name}`;
  return h.name;
}

export function AddressFields({
  coords,
  address,
  loading = false,
  onReload,
  onCopyBlockChange,
  onSnapshotChange,
}: Props) {
  const [values, setValues] = useState<EditableMap>({});
  const [seededFrom, setSeededFrom] = useState<{ coords: Props["coords"]; address: Props["address"] } | null>(null);
  if (!loading && (seededFrom?.coords !== coords || seededFrom?.address !== address)) {
    setSeededFrom({ coords, address });
    setValues(seedFromAddress(coords, address));
  }

  const fields = useMemo(() => {
    return FIELD_DEFS.map((def) => ({
      ...def,
      value: values[def.key] ?? "",
    }));
  }, [values]);

  const block = fields
    .filter((f) => f.value.trim())
    .map((f) => `${f.label}: ${f.value}`)
    .join("\n");

  useEffect(() => {
    onCopyBlockChange?.(block);
    onSnapshotChange?.({
      copyAll: block,
      postcode: (values.postcode ?? "").trim(),
      formatted: (values.formatted ?? "").trim(),
    });
  }, [block, values.postcode, values.formatted, onCopyBlockChange, onSnapshotChange]);

  const hasAddress = Boolean(
    address &&
    (address.formatted ||
      address.formattedBn ||
      address.road ||
      address.area ||
      address.district ||
      address.country),
  );
  const nearby = address?.nearby ?? [];

  function setField(key: FieldKey, value: string) {
    setValues((prev) => ({ ...prev, [key]: value }));
  }

  function applyNearby(hint: NearbyHint) {
    const label =
      hint.nameEn && hint.nameEn !== hint.name
        ? `${hint.nameEn} (${hint.name})`
        : hint.name;
    if (hint.kind === "road") {
      setField("road", hint.nameEn || hint.name);
    } else {
      setField("area", label);
    }
  }

  return (
    <section className="rounded-card border border-line bg-elev p-3.5 sm:p-5">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-3 sm:mb-4">
        <div className="min-w-0 flex-1">
          <p className="font-mono text-2xs uppercase tracking-[0.16em] text-muted">
            Checkout fields
          </p>
          <h2 className="mt-1 font-display text-xl leading-tight text-body sm:text-2xl">
            Copy what you need
          </h2>
          <p className="mt-1 text-[13px] leading-snug text-muted sm:mt-1.5 sm:text-[15px]">
            Edit if the map name differs, then copy into checkout.
          </p>
        </div>
        {hasAddress && !loading ? (
          <CopyButton value={block} label="Copy all" />
        ) : null}
      </div>

      {loading ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-line bg-surface px-4 py-10 text-center">
          <span
            className="h-5 w-5 animate-spin rounded-full border-2 border-brand-500 border-t-transparent"
            aria-hidden
          />
          <p className="text-[15px] text-muted">Looking up address…</p>
        </div>
      ) : !coords ? (
        <p className="rounded-xl border border-dashed border-line bg-surface px-4 py-8 text-center text-[15px] text-muted">
          Use your current location first — address parts will show here for
          copy/paste.
        </p>
      ) : !hasAddress ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-line bg-surface px-4 py-10 text-center">
          <p className="text-[15px] text-muted">
            Address details didn&apos;t load for this spot.
          </p>
          {onReload ? (
            <FlairButton
              type="button"
              onClick={onReload}
              variant="primary"
              className="h-11 px-5! py-0!"
            >
              Reload
            </FlairButton>
          ) : null}
        </div>
      ) : (
        <>
          {address?.note ? (
            <p className="mb-3 rounded-xl border border-brand-400/25 bg-brand-500/10 px-3 py-2 text-[13px] leading-snug text-body">
              {address.note}
            </p>
          ) : null}

          <div
            id="postcode"
            className="mb-3 rounded-2xl border border-brand-500/40 bg-brand-500/10 p-3.5 sm:mb-4 sm:p-4"
          >
            <p className="font-mono text-2xs uppercase tracking-[0.16em] text-brand-ink">
              Current postcode
            </p>
            <p className="mt-1 text-[13px] leading-snug text-body">
              Some forms only ask for this. Copy it in one tap.
            </p>
            <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
              <input
                type="text"
                value={values.postcode ?? ""}
                onChange={(e) => setField("postcode", e.target.value)}
                placeholder="Postcode"
                maxLength={32}
                enterKeyHint="done"
                autoComplete="postal-code"
                aria-label="Current postcode"
                className="h-12 min-w-0 flex-1 rounded-xl border border-line bg-elev px-3 font-mono text-2xl tracking-wide text-body outline-none placeholder:text-muted/70 focus:border-brand-400"
              />
              <CopyButton
                value={values.postcode ?? ""}
                label="Copy postcode"
                className="h-12 w-full sm:h-12 sm:w-auto"
              />
            </div>
          </div>

          {nearby.length > 0 ? (
            <div className="mb-3 sm:mb-4">
              <p className="font-mono text-2xs uppercase tracking-[0.14em] text-muted">
                Nearby — tap to fill
              </p>
              <div className="mt-2 flex gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] scrollbar-none [&::-webkit-scrollbar]:hidden sm:flex-wrap sm:overflow-visible">
                {nearby.map((hint) => (
                  <button
                    key={`${hint.kind}-${hint.name}-${hint.distanceM}`}
                    type="button"
                    onClick={() => applyNearby(hint)}
                    className="min-w-34 shrink-0 rounded-xl border border-line bg-surface px-3 py-2.5 text-left transition-colors active:border-brand-400 sm:min-w-0"
                  >
                    <span className="block text-[13px] text-body">
                      {hintLabel(hint)}
                    </span>
                    <span className="font-mono text-2xs uppercase tracking-[0.12em] text-muted">
                      {hint.kind} · {hint.distanceM}m
                    </span>
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          <ul className="space-y-2">
            {fields.map((field) => (
              <li
                key={field.key}
                id={field.key === "postcode" ? "postcode-field" : undefined}
                className={`flex flex-col gap-2 rounded-xl border p-3 sm:flex-row sm:items-center sm:gap-3 ${
                  field.key === "postcode"
                    ? "border-brand-500/40 bg-brand-500/10"
                    : "border-line bg-surface"
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                    <span className="font-mono text-2xs uppercase tracking-[0.14em] text-muted">
                      {field.label}
                    </span>
                    <span className="hidden text-2xs text-muted/80 sm:inline">
                      {field.hint}
                    </span>
                  </div>
                  {field.editable ? (
                    <input
                      type="text"
                      value={field.value}
                      onChange={(e) => setField(field.key, e.target.value)}
                      placeholder="Optional"
                      maxLength={200}
                      enterKeyHint="done"
                      autoComplete="off"
                      className="mt-1.5 w-full rounded-xl border border-line bg-elev px-3 py-2.5 font-mono text-base text-body outline-none placeholder:text-muted/70 focus:border-brand-400 sm:rounded-lg sm:px-2.5 sm:py-2 sm:text-sm"
                    />
                  ) : (
                    <p className="mt-1 wrap-break-word font-mono text-[13px] leading-relaxed text-body sm:text-sm">
                      {field.value || <span className="text-muted">—</span>}
                    </p>
                  )}
                </div>
                <CopyButton value={field.value} className="w-full sm:w-auto" />
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
