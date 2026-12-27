"use client";

import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { formatCoord, reverseGeocode } from "@/lib/geocode";
import { registerLocateHandler, setLocateBusy } from "@/lib/locate-bus";
import type { AddressParts, Coords, LocateState } from "@/lib/types";
import type { CheckoutSnapshot } from "./address-fields";
import { locationCopyAll } from "@/lib/place-copy";
import type { SavedPlace } from "@/lib/places";
import { AdColumn } from "./ad-column";
import { ContentAd, ContentAdSlots } from "./content-ads";
import { AddressFields } from "./address-fields";
import { BrandPanel } from "./brand-panel";
import { CopyButton } from "./copy-button";
import { FlairButton } from "./flair-button";
import { LocationDetailsSheet } from "./location-details-sheet";
import { SavePlaceSheet } from "./save-place-sheet";
import { ShareLocation } from "./share-location";
import { SiteFooter } from "./site-footer";

const LocationMap = dynamic(
  () => import("./location-map").then((m) => m.LocationMap),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[52vh] min-h-70 items-center justify-center border-y border-line bg-surface text-[15px] text-muted sm:h-80 sm:rounded-card sm:border-x">
        Loading map…
      </div>
    ),
  },
);

function geoErrorMessage(code: number): string {
  switch (code) {
    case 1:
      return "Location permission denied. Allow location access and try again.";
    case 2:
      return "Position unavailable. Check GPS / network and retry.";
    case 3:
      return "Location request timed out. Try again.";
    default:
      return "Could not read your location.";
  }
}

/** Left-column ad spots; the page ad budget decides which get ads. */
const CONTENT_AD_SLOTS = [
  "after-hero",
  "after-map",
  "after-fields",
  "end",
] as const;

export function LocateApp({ faq }: { faq?: ReactNode }) {
  const searchParams = useSearchParams();
  const autoLocate = searchParams.get("go") === "1";
  const [state, setState] = useState<LocateState>({
    status: "idle",
    coords: null,
    address: null,
    error: null,
  });
  const [saveOpen, setSaveOpen] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [checkout, setCheckout] = useState<CheckoutSnapshot>({
    copyAll: "",
    postcode: "",
    formatted: "",
  });
  const [savedPlace, setSavedPlace] = useState<SavedPlace | null>(null);
  const requestId = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  const resolveAddress = useCallback(async (coords: Coords) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const id = ++requestId.current;

    setState((s) => ({
      ...s,
      coords,
      address: null,
      status: "locating",
      error: null,
    }));
    try {
      const address: AddressParts = await reverseGeocode(
        coords,
        controller.signal,
      );
      if (id !== requestId.current) return;
      setState({
        status: "ready",
        coords,
        address,
        error: null,
      });
    } catch (err) {
      if (controller.signal.aborted || id !== requestId.current) return;
      setState({
        status: "ready",
        coords,
        address: null,
        error:
          err instanceof Error
            ? err.message
            : "Got coordinates, but address lookup failed.",
      });
    }
  }, []);

  const locate = useCallback(() => {
    if (!navigator.geolocation) {
      setState((s) => ({
        ...s,
        status: "error",
        error: "Geolocation is not supported in this browser.",
      }));
      return;
    }

    setState((s) => ({ ...s, status: "locating", error: null }));

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        void resolveAddress({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
        });
      },
      (err) => {
        setState((s) => ({
          ...s,
          status: "error",
          error: geoErrorMessage(err.code),
        }));
      },
      {
        enableHighAccuracy: true,
        timeout: 20000,
        maximumAge: 0,
      },
    );
  }, [resolveAddress]);

  const onMapCoordsChange = useCallback(
    (next: Coords) => {
      void resolveAddress(next);
    },
    [resolveAddress],
  );

  const { coords, address, status, error } = state;
  const isBusy = status === "locating";
  const latLngText =
    coords != null
      ? `${formatCoord(coords.lat)}, ${formatCoord(coords.lng)}`
      : "";
  const locationCopy = coords
    ? checkout.copyAll.trim() ||
      locationCopyAll({
        name: "Current location",
        address: address?.formatted,
        postcode: checkout.postcode || address?.postcode,
        lat: coords.lat,
        lng: coords.lng,
      })
    : "";

  useEffect(() => registerLocateHandler(locate), [locate]);

  useEffect(() => {
    if (autoLocate) locate();
  }, [autoLocate, locate]);

  useEffect(() => {
    if (!checkout.postcode) return;
    if (window.location.hash !== "#postcode") return;
    document.getElementById("postcode")?.scrollIntoView({
      behavior: "smooth",
      block: "center",
    });
  }, [checkout.postcode]);

  useEffect(() => {
    setLocateBusy(isBusy);
  }, [isBusy]);

  return (
    <div className="flex min-h-full flex-1 flex-col">
      <main className="shell grid flex-1 items-start gap-3 pb-3 sm:gap-5 sm:py-6 lg:grid-cols-[minmax(0,1fr)_18.75rem]">
        <ContentAdSlots slots={CONTENT_AD_SLOTS}>
          <div className="flex min-w-0 flex-col gap-3 sm:gap-5">
            {/* Phone: bottom-sheet card under the full-bleed map. Desktop: hero card. */}
            <section className="relative z-10 -mt-8 rounded-t-3xl rounded-b-card border border-line bg-elev p-4 shadow-[0_-12px_30px_rgba(0,0,0,0.18)] sm:mt-0 sm:rounded-card sm:p-5 sm:shadow-none">
              <div
                aria-hidden
                className="mx-auto -mt-1 mb-3 h-1 w-10 rounded-full bg-line sm:hidden"
              />
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-mono text-2xs uppercase tracking-[0.16em] text-muted">
                    Current location
                  </p>
                  {coords ? (
                    <button
                      type="button"
                      onClick={() => setDetailsOpen(true)}
                      className="mt-1 text-left"
                    >
                      <h1 className="font-display text-[1.35rem] leading-[1.1] text-body sm:text-3xl">
                        Lat, long &amp; checkout address
                      </h1>
                      <p className="mt-1.5 hidden text-[15px] text-muted sm:block sm:max-w-prose">
                        Tap for details and copy any field.
                      </p>
                      <p className="mt-1 text-[13px] leading-snug text-muted sm:hidden">
                        Tap for details and copy.
                      </p>
                    </button>
                  ) : (
                    <>
                      <h1 className="mt-1 font-display text-[1.35rem] leading-[1.1] text-body sm:text-3xl">
                        Lat, long &amp; checkout address
                      </h1>
                      <p className="mt-1.5 hidden text-[15px] text-muted sm:block sm:max-w-prose">
                        Unsure what to type on checkout? Pull your GPS spot, then
                        copy the fields below.
                      </p>
                      <p className="mt-1 text-[13px] leading-snug text-muted sm:hidden">
                        Tap locate → copy fields into checkout.
                      </p>
                    </>
                  )}
                </div>
              </div>

              <div className="mt-3 hidden flex-col gap-3 sm:mt-4 sm:flex sm:flex-row sm:items-center">
                <FlairButton
                  type="button"
                  onClick={locate}
                  disabled={isBusy}
                  variant="primary"
                  className="h-12 px-5! py-0!"
                >
                  {isBusy ? "Finding you…" : "Use my location"}
                </FlairButton>

                {coords ? (
                  <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-line bg-surface px-3 py-2">
                    <button
                      type="button"
                      onClick={() => setDetailsOpen(true)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <p className="font-mono text-2xs uppercase tracking-[0.12em] text-muted">
                        Lat / long
                        {coords.accuracy != null && (
                          <span className="normal-case tracking-normal">
                            {" "}
                            · ±{Math.round(coords.accuracy)}m
                          </span>
                        )}
                      </p>
                      <p className="truncate font-mono text-sm text-body">
                        {latLngText}
                      </p>
                    </button>
                    <CopyButton value={locationCopy} label="Copy all" />
                    <CopyButton value={latLngText} />
                    <span
                      aria-hidden
                      className="hidden h-6 w-px bg-line sm:block"
                    />
                    <ShareLocation
                      coords={coords}
                      address={checkout.copyAll || address?.formatted}
                      postcode={checkout.postcode || address?.postcode}
                    />
                  </div>
                ) : null}
              </div>

              {/* Phone: big locate button until we have a fix; then the lat/long chip */}
              {!coords ? (
                <div className="mt-4 sm:hidden">
                  <FlairButton
                    type="button"
                    onClick={locate}
                    disabled={isBusy}
                    variant="primary"
                    className="h-13 w-full px-5! py-0! text-[15px]!"
                  >
                    {isBusy ? "Finding you…" : "Use my location"}
                  </FlairButton>
                </div>
              ) : null}

              {coords ? (
                <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-line bg-surface px-3 py-2.5 sm:hidden">
                  <button
                    type="button"
                    onClick={() => setDetailsOpen(true)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <p className="font-mono text-2xs uppercase tracking-[0.12em] text-muted">
                      Lat / long
                      {coords.accuracy != null && (
                        <span className="normal-case tracking-normal">
                          {" "}
                          · ±{Math.round(coords.accuracy)}m
                        </span>
                      )}
                    </p>
                    <p className="truncate font-mono text-[13px] text-body">
                      {latLngText}
                    </p>
                  </button>
                  <CopyButton value={locationCopy} label="Copy all" />
                  <CopyButton value={latLngText} />
                  <div className="flex w-full min-w-0 flex-col gap-2 border-t border-line pt-2.5">
                    <span className="font-mono text-2xs uppercase tracking-[0.12em] text-muted">
                      Send to
                    </span>
                    <ShareLocation
                      coords={coords}
                      address={checkout.copyAll || address?.formatted}
                      postcode={checkout.postcode || address?.postcode}
                      className="w-full justify-between"
                    />
                  </div>
                </div>
              ) : null}

              {checkout.postcode ? (
                <a
                  href="#postcode"
                  className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-brand-500/40 bg-brand-500/10 px-3 py-2.5"
                >
                  <span>
                    <span className="block font-mono text-2xs uppercase tracking-[0.12em] text-brand-ink">
                      Current postcode
                    </span>
                    <span className="font-mono text-xl font-semibold tracking-wide text-body">
                      {checkout.postcode}
                    </span>
                  </span>
                  <span className="text-[13px] font-medium text-brand-ink">
                    Copy
                  </span>
                </a>
              ) : null}

              {coords ? (
                <button
                  type="button"
                  onClick={() => setSaveOpen(true)}
                  className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-brand-500/50 bg-brand-500/10 py-3 text-[15px] font-semibold text-brand-ink transition-transform active:scale-[0.99] sm:w-auto sm:px-5 sm:py-2.5 sm:text-sm"
                >
                  <svg
                    viewBox="0 0 24 24"
                    width={18}
                    height={18}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={1.9}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden
                  >
                    <path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11Z" />
                    <path d="M12 7v6M9 10h6" />
                  </svg>
                  Save this place with a landmark
                </button>
              ) : null}

              {error ? (
                <p
                  role="alert"
                  className="mt-3 rounded-xl border border-danger/30 bg-danger/10 px-3 py-2 text-[14px] text-danger"
                >
                  {error}
                </p>
              ) : null}
            </section>

            <ContentAd slot="after-hero" />

            {/* Phone: map first, edge to edge. Desktop: below the hero. */}
            <div className="-mx-5 order-first sm:order-0 sm:mx-0">
              <LocationMap
                coords={coords}
                onCoordsChange={onMapCoordsChange}
                pinPhoto={savedPlace?.photos[0]?.url ?? null}
                photos={savedPlace?.photos ?? []}
                photoTitle={savedPlace?.name ?? "Saved place"}
              />
            </div>

            <ContentAd slot="after-map" />

            <div id="checkout-fields">
              <AddressFields
                coords={coords}
                address={address}
                loading={isBusy}
                onReload={
                  coords
                    ? () => {
                        void resolveAddress(coords);
                      }
                    : locate
                }
                onSnapshotChange={setCheckout}
              />
            </div>

            <ContentAd slot="after-fields" />

            <div className="lg:hidden">
              <BrandPanel />
            </div>

            <ContentAd slot="end" />
          </div>

          <AdColumn />
        </ContentAdSlots>
      </main>

      {faq}

      <SiteFooter />

      {detailsOpen && coords ? (
        <LocationDetailsSheet
          name="Current location"
          address={checkout.copyAll || address?.formatted}
          postcode={checkout.postcode || address?.postcode}
          lat={coords.lat}
          lng={coords.lng}
          accuracyM={coords.accuracy ?? null}
          photos={savedPlace?.photos ?? []}
          onClose={() => setDetailsOpen(false)}
        />
      ) : null}

      {saveOpen && coords ? (
        <SavePlaceSheet
          coords={coords}
          address={checkout.formatted || address?.formatted}
          checkoutCopy={checkout.copyAll}
          postcode={checkout.postcode || address?.postcode}
          onClose={() => setSaveOpen(false)}
          onSaved={setSavedPlace}
        />
      ) : null}
    </div>
  );
}
