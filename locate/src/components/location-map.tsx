"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type {
  Map as MapLibreMap,
  Marker,
  StyleSpecification,
} from "maplibre-gl";
import type { Coords } from "@/lib/types";
import { PhotoLightbox } from "./photo-gallery";

type Photo = { id: string; url: string };

type Props = {
  coords: Coords | null;
  className?: string;
  onCoordsChange?: (coords: Coords) => void;
  /** Shared / generated pin: no drag, no tap-to-move. */
  readOnly?: boolean;
  /** Small cover photo shown on the map pin. */
  pinPhoto?: string | null;
  photos?: Photo[];
  photoTitle?: string;
};

type MapView = "map" | "satellite" | "hybrid" | "terrain";
type MapSize = "s" | "m" | "l" | "xl" | "full";

const DEFAULT_CENTER: [number, number] = [90.4125, 23.8103]; // lng, lat
const DEFAULT_ZOOM = 12;
const LOCATE_ZOOM = 16;
const SIZE_KEY = "locate-map-size";

const VIEWS: { id: MapView; label: string }[] = [
  { id: "map", label: "Map" },
  { id: "satellite", label: "Satellite" },
  { id: "hybrid", label: "Hybrid" },
  { id: "terrain", label: "Terrain" },
];

const SIZES: { id: MapSize; label: string; className: string }[] = [
  { id: "s", label: "S", className: "h-45 sm:h-55" },
  {
    id: "m",
    label: "M",
    className: "h-[38vh] min-h-60 sm:h-80",
  },
  {
    id: "l",
    label: "L",
    className: "h-[52vh] min-h-75 sm:min-h-85 sm:h-105",
  },
  {
    id: "xl",
    label: "XL",
    className: "h-[68vh] min-h-95 sm:min-h-105 sm:h-140",
  },
  {
    id: "full",
    label: "Full",
    // Placeholder only — Full uses a fixed viewport overlay
    className: "h-[52vh] min-h-75",
  },
];

function defaultSizeForDevice(): MapSize {
  if (typeof window === "undefined") return "l";
  return window.matchMedia("(max-width: 640px)").matches ? "l" : "m";
}

function readSavedSize(): MapSize {
  if (typeof window === "undefined") return "l";
  const v = window.localStorage.getItem(SIZE_KEY);
  if (v === "s" || v === "m" || v === "l" || v === "xl" || v === "full") return v;
  return defaultSizeForDevice();
}

function rasterStyle(
  tiles: string[],
  attribution: string,
  maxzoom = 19,
): StyleSpecification {
  return {
    version: 8,
    sources: {
      basemap: {
        type: "raster",
        tiles,
        tileSize: 256,
        attribution,
        maxzoom,
      },
    },
    layers: [
      {
        id: "basemap",
        type: "raster",
        source: "basemap",
      },
    ],
  };
}

function hybridStyle(): StyleSpecification {
  return {
    version: 8,
    sources: {
      sat: {
        type: "raster",
        tiles: [
          "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
        ],
        tileSize: 256,
        attribution: "Tiles © Esri",
        maxzoom: 19,
      },
      labels: {
        type: "raster",
        tiles: [
          "https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}",
        ],
        tileSize: 256,
        attribution: "Labels © Esri",
        maxzoom: 19,
      },
    },
    layers: [
      { id: "sat", type: "raster", source: "sat" },
      { id: "labels", type: "raster", source: "labels" },
    ],
  };
}

function styleForView(view: MapView): StyleSpecification {
  switch (view) {
    case "satellite":
      return rasterStyle(
        [
          "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
        ],
        "Tiles © Esri",
      );
    case "hybrid":
      return hybridStyle();
    case "terrain":
      return rasterStyle(
        ["https://tile.opentopomap.org/{z}/{x}/{y}.png"],
        "© OpenTopoMap (CC-BY-SA)",
        17,
      );
    case "map":
    default:
      return rasterStyle(
        ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
        "© OpenStreetMap",
      );
  }
}

function photoMarkerEl(url: string) {
  const wrap = document.createElement("button");
  wrap.type = "button";
  wrap.className = "map-photo-pin";
  wrap.setAttribute("aria-label", "View place photo");
  const img = document.createElement("img");
  img.src = url;
  img.alt = "";
  img.draggable = false;
  wrap.appendChild(img);
  const stem = document.createElement("span");
  stem.className = "map-photo-pin-stem";
  stem.setAttribute("aria-hidden", "true");
  wrap.appendChild(stem);
  return wrap;
}

export function LocationMap({
  coords,
  className = "",
  onCoordsChange,
  readOnly = false,
  pinPhoto = null,
  photos = [],
  photoTitle = "Place",
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const markerRef = useRef<Marker | null>(null);
  const onChangeRef = useRef(onCoordsChange);
  const readOnlyRef = useRef(readOnly);
  const pinPhotoRef = useRef(pinPhoto);
  const applyingView = useRef(false);
  const lastViewRef = useRef<MapView | null>(null);
  const [preview, setPreview] = useState<{
    url: string;
    x: number;
    y: number;
  } | null>(null);
  const [lightbox, setLightbox] = useState<number | null>(null);
  const photosRef = useRef(photos);
  const openPhotosRef = useRef(() => {});

  useEffect(() => {
    onChangeRef.current = onCoordsChange;
  }, [onCoordsChange]);

  useEffect(() => {
    readOnlyRef.current = readOnly;
  }, [readOnly]);

  useEffect(() => {
    pinPhotoRef.current = pinPhoto;
  }, [pinPhoto]);

  useEffect(() => {
    photosRef.current = photos;
  }, [photos]);

  useEffect(() => {
    openPhotosRef.current = () => {
      if (photosRef.current.length) setLightbox(0);
    };
  }, []);

  const [view, setView] = useState<MapView>("map");
  const [is3d, setIs3d] = useState(false);
  const [size, setSize] = useState<MapSize>(() =>
    typeof window === "undefined" ? "l" : readSavedSize(),
  );
  const [ready, setReady] = useState(false);

  const sizeClass =
    SIZES.find((s) => s.id === size)?.className ?? SIZES[1].className;

  function changeSize(next: MapSize) {
    setSize(next);
    try {
      window.localStorage.setItem(SIZE_KEY, next);
    } catch {
      /* ignore */
    }
  }

  const placeMarker = useCallback(async (lat: number, lng: number) => {
    const maplibre = await import("maplibre-gl");
    const map = mapRef.current;
    if (!map) return;

    const photo = pinPhotoRef.current;
    const existing = markerRef.current;
    const existingPhoto = existing?.getElement().classList.contains("map-photo-pin");
    if (existing && Boolean(photo) === Boolean(existingPhoto)) {
      existing.setLngLat([lng, lat]);
      if (photo) {
        const img = existing.getElement().querySelector("img");
        if (img && img.src !== photo) img.src = photo;
      }
      return;
    }
    existing?.remove();
    markerRef.current = null;

    const marker = photo
      ? new maplibre.Marker({
          element: photoMarkerEl(photo),
          anchor: "bottom",
          draggable: !readOnlyRef.current,
        })
      : new maplibre.Marker({
          color: readOnlyRef.current ? "#22c55e" : "#1b63ff",
          draggable: !readOnlyRef.current,
        });

    marker.setLngLat([lng, lat]).addTo(map);

    if (!readOnlyRef.current) {
      marker.on("dragend", () => {
        const ll = marker.getLngLat();
        onChangeRef.current?.({ lat: ll.lat, lng: ll.lng });
      });
    }

    if (photo) {
      const el = marker.getElement();
      const showPreview = () => {
        if (!window.matchMedia("(pointer: fine)").matches) return;
        const box = el.getBoundingClientRect();
        setPreview({
          url: pinPhotoRef.current || photo,
          x: box.left + box.width / 2,
          y: box.top,
        });
      };
      el.addEventListener("mouseenter", showPreview);
      el.addEventListener("mouseleave", () => setPreview(null));
      el.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        setPreview(null);
        openPhotosRef.current();
      });
    }

    markerRef.current = marker;
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function init() {
      const { ensureMapLibreWorker } = await import("@/lib/maplibre");
      await ensureMapLibreWorker();
      const maplibre = await import("maplibre-gl");
      await import("maplibre-gl/dist/maplibre-gl.css");
      if (cancelled || !containerRef.current || mapRef.current) return;

      const center: [number, number] = coords
        ? [coords.lng, coords.lat]
        : DEFAULT_CENTER;

      const map = new maplibre.Map({
        container: containerRef.current,
        style: styleForView("map"),
        center,
        zoom: coords ? LOCATE_ZOOM : DEFAULT_ZOOM,
        pitch: 0,
        bearing: 0,
        attributionControl: { compact: true },
      });

      map.addControl(
        new maplibre.NavigationControl({
          visualizePitch: true,
          showCompass: true,
        }),
        "top-right",
      );

      map.on("click", (e) => {
        if (readOnlyRef.current) return;
        const { lat, lng } = e.lngLat;
        void placeMarker(lat, lng);
        onChangeRef.current?.({ lat, lng });
      });

      map.on("load", () => {
        if (cancelled) return;
        setReady(true);
        if (coords) {
          void placeMarker(coords.lat, coords.lng);
        }
        map.resize();
      });

      mapRef.current = map;
    }

    void init();

    return () => {
      cancelled = true;
      markerRef.current?.remove();
      markerRef.current = null;
      mapRef.current?.remove();
      mapRef.current = null;
      setReady(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !coords || !ready) return;

    const { lat, lng } = coords;
    void placeMarker(lat, lng);
    map.easeTo({
      center: [lng, lat],
      zoom: Math.max(map.getZoom(), LOCATE_ZOOM),
      duration: 600,
    });
  }, [coords, ready, placeMarker]);

  useEffect(() => {
    const map = mapRef.current;
    const pos = markerRef.current?.getLngLat();
    if (!map || !ready || !pos) return;
    markerRef.current?.remove();
    markerRef.current = null;
    void placeMarker(pos.lat, pos.lng);
  }, [pinPhoto, readOnly, ready, placeMarker]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    if (lastViewRef.current === view) return;

    applyingView.current = true;
    lastViewRef.current = view;
    const markerPos = markerRef.current?.getLngLat();

    map.setStyle(styleForView(view));

    map.once("style.load", () => {
      if (markerPos) {
        void placeMarker(markerPos.lat, markerPos.lng);
      }
      applyingView.current = false;
      map.resize();
    });
  }, [view, ready, placeMarker]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;

    if (is3d) {
      map.easeTo({
        pitch: 60,
        bearing: map.getBearing() || -20,
        duration: 700,
      });
    } else {
      map.easeTo({
        pitch: 0,
        bearing: 0,
        duration: 500,
      });
    }
  }, [is3d, ready]);

  const isFull = size === "full";
  const prevSizeRef = useRef<MapSize>("l");

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const id = window.requestAnimationFrame(() => {
      map.resize();
      // second tick after fixed layout settles
      window.setTimeout(() => map.resize(), 50);
    });
    return () => window.cancelAnimationFrame(id);
  }, [size, ready, isFull]);

  useEffect(() => {
    if (!isFull) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        changeSize(prevSizeRef.current === "full" ? "l" : prevSizeRef.current);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [isFull]);

  function selectSize(next: MapSize) {
    if (next === "full") {
      if (size !== "full") prevSizeRef.current = size;
      changeSize("full");
      return;
    }
    changeSize(next);
  }

  function exitFull() {
    changeSize(prevSizeRef.current === "full" ? "l" : prevSizeRef.current);
  }

  return (
    <>
      {/* Spacer so page layout doesn’t jump when map goes fixed fullscreen */}
      {isFull ? (
        <div className={`flex flex-col gap-2 ${className}`} aria-hidden>
          <div className="h-9" />
          <div className="h-[52vh] min-h-75" />
        </div>
      ) : null}

      <div
        className={
          isFull
            ? "fixed inset-0 z-1200 flex flex-col bg-ink"
            : `relative flex flex-col gap-2 ${className}`
        }
        role={isFull ? "dialog" : undefined}
        aria-modal={isFull ? true : undefined}
        aria-label={isFull ? "Fullscreen map" : undefined}
      >
        <div
          className={
            isFull
              ? "pointer-events-none absolute inset-x-0 top-0 z-20 p-3 pt-[max(0.75rem,env(safe-area-inset-top))]"
              : "px-3 pt-3 sm:px-0 sm:pt-0"
          }
        >
          <div
            className={`flex items-center gap-2 overflow-x-auto pb-0.5 [-ms-overflow-style:none] scrollbar-none [&::-webkit-scrollbar]:hidden ${
              isFull ? "pointer-events-auto" : ""
            }`}
          >
            <div className="flex shrink-0 gap-1 rounded-xl border border-line bg-elev/95 p-1 shadow-sm backdrop-blur-sm">
              {SIZES.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => selectSize(s.id)}
                  className={`inline-flex h-9 min-w-9 items-center justify-center rounded-lg px-2.5 font-mono text-2xs uppercase tracking-[0.12em] transition-colors sm:h-8 ${
                    size === s.id
                      ? "bg-brand-500 text-white"
                      : "text-muted active:bg-surface"
                  }`}
                  aria-pressed={size === s.id}
                  aria-label={`Map size ${s.label}`}
                >
                  {s.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setIs3d((v) => !v)}
              className={`inline-flex h-9 shrink-0 items-center rounded-xl border border-line px-3 font-mono text-2xs uppercase tracking-[0.12em] shadow-sm backdrop-blur-sm transition-colors sm:h-8 ${
                is3d
                  ? "border-brand-500 bg-brand-500 text-white"
                  : "bg-elev/95 text-muted active:bg-surface"
              }`}
            >
              3D
            </button>
            {isFull ? (
              <button
                type="button"
                onClick={exitFull}
                className="inline-flex h-9 shrink-0 items-center rounded-xl border border-line bg-elev/95 px-3 font-mono text-2xs uppercase tracking-[0.12em] text-body shadow-sm backdrop-blur-sm sm:h-8"
              >
                Close
              </button>
            ) : null}
          </div>
        </div>

        <div
          className={
            isFull
              ? `relative min-h-0 flex-1 overflow-hidden shadow-[inset_0_0_100px_rgba(0,0,0,0.35)]`
              : `relative z-0 isolate overflow-hidden border-y border-line bg-surface sm:rounded-card sm:border-x shadow-[inset_0_0_70px_rgba(0,0,0,0.2)] transition-[height] duration-300 ease-(--ease-fluid) ${sizeClass}`
          }
        >
          <div
            ref={containerRef}
            className="h-full min-h-45 w-full touch-manipulation"
          />

          <div className="absolute left-2 top-2 z-10 max-w-[calc(100%-4.5rem)] sm:left-3 sm:top-3 sm:max-w-[calc(100%-5.5rem)]">
            <div
              className={`flex gap-1 overflow-x-auto rounded-xl border border-line bg-elev/95 p-1 shadow-sm backdrop-blur-sm [-ms-overflow-style:none] scrollbar-none [&::-webkit-scrollbar]:hidden ${
                isFull ? "mt-14" : ""
              }`}
            >
              {VIEWS.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => setView(v.id)}
                  className={`inline-flex h-8 shrink-0 items-center rounded-lg px-2.5 font-mono text-2xs uppercase tracking-widest transition-colors ${
                    view === v.id
                      ? "bg-brand-500 text-white"
                      : "text-muted active:bg-surface"
                  }`}
                >
                  {v.label}
                </button>
              ))}
            </div>
          </div>

          {!isFull ? (
            <p className="pointer-events-none absolute bottom-11 left-2 right-2 z-10 sm:bottom-2 rounded-lg bg-elev/90 px-2 py-1 text-center font-mono text-2xs uppercase tracking-widest text-muted backdrop-blur-sm">
              {pinPhoto ? (
                <>
                  <span className="sm:hidden">Tap the photo to view it</span>
                  <span className="hidden sm:inline">
                    Hover the photo to enlarge · click for full view
                  </span>
                </>
              ) : readOnly ? (
                <span>Pin shows this saved location</span>
              ) : (
                <>
                  <span className="sm:hidden">Tap map or drag pin</span>
                  <span className="hidden sm:inline">
                    Drag pin or tap map · right-drag to rotate in 3D
                  </span>
                </>
              )}
            </p>
          ) : null}
        </div>
      </div>

      {preview
        ? createPortal(
            <div
              className="pointer-events-none fixed z-1300 hidden sm:block"
              style={{
                left: preview.x,
                top: preview.y,
                transform: "translate(-50%, calc(-100% - 10px))",
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={preview.url}
                alt=""
                className="max-h-56 max-w-72 rounded-xl border border-line bg-elev object-cover shadow-2xl"
              />
            </div>,
            document.body,
          )
        : null}

      {lightbox != null && photos.length ? (
        <PhotoLightbox
          photos={photos}
          index={lightbox}
          title={photoTitle}
          onIndex={setLightbox}
          onClose={() => setLightbox(null)}
        />
      ) : null}
    </>
  );
}
