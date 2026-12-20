"use client";

import dynamic from "next/dynamic";
import { useCallback, useRef, useState, type ReactNode } from "react";
import { formatCoord, reverseGeocode } from "@/lib/geocode";
import { wpseemolSiteUrl } from "@/lib/site";
import type { AddressParts, Coords, LocateState } from "@/lib/types";
import { AddressFields } from "./address-fields";
import { BrandPanel } from "./brand-panel";
import { CopyButton } from "./copy-button";
import { FlairButton } from "./flair-button";

const LocationMap = dynamic(
    () => import("./location-map").then((m) => m.LocationMap),
    {
        ssr: false,
        loading: () => (
            <div className="flex h-[48vh] min-h-70 items-center justify-center rounded-card border border-line bg-surface text-[15px] text-muted sm:h-80">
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

export function LocateApp({ faq }: { faq?: ReactNode }) {
    const [state, setState] = useState<LocateState>({
        status: "idle",
        coords: null,
        address: null,
        error: null,
    });
    const [copyBlock, setCopyBlock] = useState("");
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
        setCopyBlock("");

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

    const onCopyBlockChange = useCallback((block: string) => {
        setCopyBlock(block);
    }, []);

    return (
        <div className="flex min-h-full flex-1 flex-col pb-[calc(4.75rem+env(safe-area-inset-bottom))] lg:pb-0">
            <main className="shell flex flex-1 flex-col gap-3 px-3 py-3 sm:gap-5 sm:px-6 sm:py-6 xl:px-10 lg:grid lg:grid-cols-[minmax(0,1fr)_280px] lg:items-start xl:grid-cols-[minmax(0,1fr)_320px]">
                <div className="flex min-w-0 flex-col gap-3 sm:gap-5">
                    {/* Compact hero — phone first */}
                    <section className="rounded-card border border-line bg-elev p-3.5 sm:p-5">
                        <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                                <p className="font-mono text-2xs uppercase tracking-[0.16em] text-muted">
                                    Current location
                                </p>
                                <h1 className="mt-1 font-display text-[1.35rem] leading-[1.1] text-body sm:text-3xl">
                                    Lat, long &amp; checkout address
                                </h1>
                                <p className="mt-1.5 hidden text-[15px] text-muted sm:block sm:max-w-prose">
                                    Unsure what to type on checkout? Pull your
                                    GPS spot, then copy the fields below.
                                </p>
                                <p className="mt-1 text-[13px] leading-snug text-muted sm:hidden">
                                    Tap locate → copy fields into checkout.
                                </p>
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
                                <div className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-line bg-surface px-3 py-2">
                                    <div className="min-w-0 flex-1">
                                        <p className="font-mono text-2xs uppercase tracking-[0.12em] text-muted">
                                            Lat / long
                                            {coords.accuracy != null && (
                                                <span className="normal-case tracking-normal">
                                                    {" "}
                                                    · ±
                                                    {Math.round(
                                                        coords.accuracy,
                                                    )}
                                                    m
                                                </span>
                                            )}
                                        </p>
                                        <p className="truncate font-mono text-sm text-body">
                                            {latLngText}
                                        </p>
                                    </div>
                                    <CopyButton value={latLngText} />
                                </div>
                            ) : null}
                        </div>

                        {/* Mobile lat/long chip under hero */}
                        {coords ? (
                            <div className="mt-3 flex items-center gap-2 rounded-xl border border-line bg-surface px-3 py-2.5 sm:hidden">
                                <div className="min-w-0 flex-1">
                                    <p className="font-mono text-2xs uppercase tracking-[0.12em] text-muted">
                                        Lat / long
                                        {coords.accuracy != null && (
                                            <span className="normal-case tracking-normal">
                                                {" "}
                                                · ±{Math.round(coords.accuracy)}
                                                m
                                            </span>
                                        )}
                                    </p>
                                    <p className="truncate font-mono text-[13px] text-body">
                                        {latLngText}
                                    </p>
                                </div>
                                <CopyButton value={latLngText} />
                            </div>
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

                    {/* Map early — primary on phone */}
                    <LocationMap
                        coords={coords}
                        onCoordsChange={onMapCoordsChange}
                    />

                    <div id="checkout-fields">
                        <AddressFields
                            coords={coords}
                            address={address}
                            loading={isBusy}
                            onCopyBlockChange={onCopyBlockChange}
                            onReload={
                                coords
                                    ? () => {
                                          void resolveAddress(coords);
                                      }
                                    : locate
                            }
                        />
                    </div>

                    <div className="lg:hidden">
                        <BrandPanel compact />
                    </div>
                </div>

                <div className="hidden lg:sticky lg:top-4 lg:block">
                    <BrandPanel />
                </div>
            </main>

            {faq}

            <footer className="border-t border-line">
                <div className="shell flex flex-col gap-1 px-3 py-4 text-[13px] text-muted sm:flex-row sm:items-center sm:justify-between sm:px-6 xl:px-10">
                    <p>
                        Locate · by{" "}
                        <a
                            href={wpseemolSiteUrl()}
                            className="text-brand-ink underline-offset-2 hover:underline"
                            target="_blank"
                            rel="noopener noreferrer"
                        >
                            Seemol Chakroborti (wpSeemol)
                        </a>
                    </p>
                    <p className="font-mono text-2xs uppercase tracking-[0.12em]">
                        Map data © OpenStreetMap
                    </p>
                </div>
            </footer>

            {/* Phone sticky action bar */}
            <div className="fixed inset-x-0 bottom-0 z-1000 border-t border-line bg-ink/95 px-3 pt-2.5 pb-[max(0.65rem,env(safe-area-inset-bottom))] backdrop-blur-md lg:hidden">
                <div className="mx-auto flex max-w-lg gap-2">
                    <FlairButton
                        type="button"
                        onClick={locate}
                        disabled={isBusy}
                        variant="primary"
                        className="h-12 flex-1 px-4! py-0! text-[15px]!"
                    >
                        {isBusy
                            ? "Finding…"
                            : coords
                              ? "Relocate"
                              : "Use my location"}
                    </FlairButton>
                    {copyBlock ? (
                        <CopyButton
                            value={copyBlock}
                            label="Copy all"
                            className="h-12 flex-1"
                        />
                    ) : (
                        <FlairButton
                            type="button"
                            onClick={() => {
                                document
                                    .getElementById("checkout-fields")
                                    ?.scrollIntoView({
                                        behavior: "smooth",
                                        block: "start",
                                    });
                            }}
                            variant="ghost"
                            className="h-12 flex-1 px-4! py-0! text-[15px]!"
                        >
                            Fields
                        </FlairButton>
                    )}
                </div>
            </div>
        </div>
    );
}
