"use client";

import {
    useCallback,
    useEffect,
    useRef,
    useState,
    type KeyboardEvent as ReactKeyboardEvent,
    type PointerEvent as ReactPointerEvent,
} from "react";

type MapStyle = "street" | "satellite";

type SpotPreset = {
    id: string;
    shortLabel: string;
    x: number; // 0..100 percentage on map canvas
    y: number; // 0..100 percentage on map canvas
    road: string;
    area: string;
    city: string;
    postcode: string;
    accuracyM: number;
};

const PRESETS: SpotPreset[] = [
    {
        id: "sonadanga",
        shortLabel: "Sonadanga",
        x: 34,
        y: 44,
        road: "Majid Sarani, House 18",
        area: "Sonadanga R/A",
        city: "Khulna",
        postcode: "9100",
        accuracyM: 6,
    },
    {
        id: "shibbari",
        shortLabel: "Shibbari",
        x: 58,
        y: 35,
        road: "KDA Avenue, Plot 42",
        area: "Shibbari More",
        city: "Khulna",
        postcode: "9100",
        accuracyM: 5,
    },
    {
        id: "boyra",
        shortLabel: "Boyra",
        x: 24,
        y: 25,
        road: " Boyra Main Rd, House 7",
        area: "Boyra Bazar",
        city: "Khulna",
        postcode: "9000",
        accuracyM: 8,
    },
    {
        id: "royal",
        shortLabel: "Royal More",
        x: 68,
        y: 66,
        road: "Khan Jahan Ali Rd, #11",
        area: "Royal More",
        city: "Khulna",
        postcode: "9100",
        accuracyM: 6,
    },
];

const EXTRA_ROADS = [
    { x: 48, y: 55, road: " Sher-e-Bangla Rd", area: "Moylapota", postcode: "9100" },
    { x: 78, y: 28, road: "Upper Jessore Rd", area: "ferry Ghat", postcode: "9100" },
    { x: 20, y: 72, road: "Gollamari Link Rd", area: "Gollamari", postcode: "9208" },
];

const PLUS_CHARS = "23456789CFGHJMPQRVWX";

function clamp(n: number, min: number, max: number) {
    return Math.min(max, Math.max(min, n));
}

function resolveSpotDetails(x: number, y: number) {
    // Interpolate realistic Khulna coordinates across the stylized viewport
    const lat = 22.8325 - (y / 100) * 0.036;
    const lng = 89.534 + (x / 100) * 0.042;

    // Snap street/area metadata to nearest known neighborhood or road anchor
    let bestPreset: SpotPreset | null = null;
    let bestPresetDist = Infinity;
    for (const p of PRESETS) {
        const d = Math.hypot(p.x - x, p.y - y);
        if (d < bestPresetDist) {
            bestPresetDist = d;
            bestPreset = p;
        }
    }

    if (bestPreset && bestPresetDist < 5.5) {
        const p1 = PLUS_CHARS[Math.floor(x / 5.2) % PLUS_CHARS.length];
        const p2 = PLUS_CHARS[Math.floor(y / 5.2) % PLUS_CHARS.length];
        return {
            lat: lat.toFixed(6),
            lng: lng.toFixed(6),
            road: bestPreset.road.trim(),
            area: bestPreset.area,
            city: bestPreset.city,
            postcode: bestPreset.postcode,
            accuracyM: bestPreset.accuracyM,
            plusCode: `7MJF+R${p1}${p2}`,
            presetId: bestPreset.id,
        };
    }

    const candidates = [
        ...PRESETS.map((p) => ({
            x: p.x,
            y: p.y,
            road: p.road.trim().replace(/,\s*(House|Plot|#)\s*\d+$/i, ""),
            area: p.area,
            postcode: p.postcode,
        })),
        ...EXTRA_ROADS.map((r) => ({
            ...r,
            road: r.road.trim(),
            area:
                r.area.charAt(0).toUpperCase() + r.area.slice(1),
        })),
    ];

    let nearest = candidates[0]!;
    let minD = Infinity;
    for (const c of candidates) {
        const d = Math.hypot(c.x - x, c.y - y);
        if (d < minD) {
            minD = d;
            nearest = c;
        }
    }

    const houseNo = 1 + (Math.round(x * 1.7 + y * 1.3) % 64);
    const accuracyM = 5 + (Math.round(x + y) % 6);
    const p1 = PLUS_CHARS[Math.floor(clamp(x, 0, 99) / 5) % PLUS_CHARS.length];
    const p2 = PLUS_CHARS[Math.floor(clamp(y, 0, 99) / 5) % PLUS_CHARS.length];

    return {
        lat: lat.toFixed(6),
        lng: lng.toFixed(6),
        road: `${nearest.road}, House ${houseNo}`,
        area: nearest.area,
        city: "Khulna",
        postcode: nearest.postcode,
        accuracyM,
        plusCode: `7MJF+R${p1}${p2}`,
        presetId: null as string | null,
    };
}

export function LocateHeroPreview() {
    const [pos, setPos] = useState<{ x: number; y: number }>({
        x: PRESETS[0]!.x,
        y: PRESETS[0]!.y,
    });
    const [mapStyle, setMapStyle] = useState<MapStyle>("street");
    const [dragging, setDragging] = useState(false);
    const [autoTour, setAutoTour] = useState(true);
    const [copiedTarget, setCopiedTarget] = useState<"coords" | "address" | null>(
        null,
    );

    const mapRef = useRef<HTMLDivElement>(null);
    const copyTimerRef = useRef<number>(0);
    const stepRef = useRef(0);

    // Gentle auto-tour across presets until the user clicks or drags the map
    useEffect(() => {
        if (!autoTour) return;
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
            return;
        }
        const id = window.setInterval(() => {
            stepRef.current = (stepRef.current + 1) % PRESETS.length;
            const next = PRESETS[stepRef.current]!;
            setPos({ x: next.x, y: next.y });
        }, 3200);
        return () => window.clearInterval(id);
    }, [autoTour]);

    useEffect(() => {
        return () => window.clearTimeout(copyTimerRef.current);
    }, []);

    const updateFromClientXY = useCallback((clientX: number, clientY: number) => {
        const el = mapRef.current;
        if (!el) return;
        const rect = el.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return;
        const x = clamp(((clientX - rect.left) / rect.width) * 100, 8, 92);
        const y = clamp(((clientY - rect.top) / rect.height) * 100, 12, 88);
        setPos({ x, y });
    }, []);

    const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
        if ((e.target as HTMLElement).closest("[data-map-control]")) return;
        setAutoTour(false);
        setDragging(true);
        e.currentTarget.setPointerCapture(e.pointerId);
        updateFromClientXY(e.clientX, e.clientY);
    };

    const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
        if (!dragging) return;
        updateFromClientXY(e.clientX, e.clientY);
    };

    const stopDrag = (e: ReactPointerEvent<HTMLDivElement>) => {
        if (!dragging) return;
        setDragging(false);
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
            e.currentTarget.releasePointerCapture(e.pointerId);
        }
    };

    const onMapKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
        const step = e.shiftKey ? 8 : 4;
        let dx = 0;
        let dy = 0;
        if (e.key === "ArrowLeft") dx = -step;
        else if (e.key === "ArrowRight") dx = step;
        else if (e.key === "ArrowUp") dy = -step;
        else if (e.key === "ArrowDown") dy = step;
        else return;

        e.preventDefault();
        setAutoTour(false);
        setPos((p) => ({
            x: clamp(p.x + dx, 8, 92),
            y: clamp(p.y + dy, 12, 88),
        }));
    };

    const selectPreset = (preset: SpotPreset, index: number) => {
        setAutoTour(false);
        stepRef.current = index;
        setPos({ x: preset.x, y: preset.y });
    };

    const details = resolveSpotDetails(pos.x, pos.y);
    const coordsText = `${details.lat}, ${details.lng}`;
    const fullAddressText = `${details.road}, ${details.area}, ${details.city} ${details.postcode}, Bangladesh (${coordsText})`;

    const copyValue = async (target: "coords" | "address", text: string) => {
        try {
            await navigator.clipboard.writeText(text);
            setCopiedTarget(target);
            window.clearTimeout(copyTimerRef.current);
            copyTimerRef.current = window.setTimeout(
                () => setCopiedTarget(null),
                1500,
            );
        } catch {
            setCopiedTarget(null);
        }
    };

    const isSat = mapStyle === "satellite";

    return (
        <div
            className="-mx-1.5 min-w-0 rounded-2xl border border-line bg-surface p-2.5 shadow-sm sm:mx-0 sm:p-4"
            aria-label="Interactive design preview of how Locate works"
        >
            {/* Preview header: status + quick spot chips */}
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex items-center gap-2">
                    <span className="relative flex h-2 w-2" aria-hidden>
                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-signal opacity-75" />
                        <span className="relative inline-flex h-2 w-2 rounded-full bg-signal" />
                    </span>
                    <span className="font-mono text-2xs uppercase tracking-[0.14em] text-muted">
                        {autoTour ? "Live preview · tap map" : "Interactive preview"}
                    </span>
                </div>

                <div
                    className="flex items-center gap-1 rounded-lg border border-line bg-elev p-0.5"
                    role="group"
                    aria-label="Preview map style"
                >
                    {(["street", "satellite"] as MapStyle[]).map((mode) => (
                        <button
                            key={mode}
                            type="button"
                            onClick={() => setMapStyle(mode)}
                            className={`rounded-md px-2 py-1 font-mono text-[10px] uppercase tracking-[0.1em] transition-colors ${
                                mapStyle === mode
                                    ? "bg-brand-500 text-white"
                                    : "text-muted hover:text-body"
                            }`}
                        >
                            {mode === "street" ? "Map" : "Grid"}
                        </button>
                    ))}
                </div>
            </div>

            {/* Stylized interactive map stage (pure SVG/CSS design — no permission needed) */}
            <div
                ref={mapRef}
                role="application"
                tabIndex={0}
                aria-label="Stylized map preview. Click or drag anywhere, or use arrow keys, to move the location pin and see updated coordinates and checkout address."
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={stopDrag}
                onPointerCancel={stopDrag}
                onKeyDown={onMapKeyDown}
                className={`relative h-52 w-full select-none overflow-hidden rounded-xl border border-line touch-none sm:h-56 ${
                    dragging ? "cursor-grabbing" : "cursor-crosshair"
                } ${
                    isSat
                        ? "bg-[#091428] text-white"
                        : "bg-elev text-body"
                }`}
            >
                {/* Vector street & block illustration */}
                <svg
                    viewBox="0 0 400 230"
                    preserveAspectRatio="xMidYMid slice"
                    className="pointer-events-none absolute inset-0 h-full w-full"
                    aria-hidden
                >
                    <defs>
                        <pattern
                            id="locate-preview-grid"
                            width="28"
                            height="28"
                            patternUnits="userSpaceOnUse"
                        >
                            <path
                                d="M 28 0 L 0 0 0 28"
                                fill="none"
                                stroke={
                                    isSat
                                        ? "rgba(133, 166, 255, 0.16)"
                                        : "currentColor"
                                }
                                strokeOpacity={isSat ? 1 : 0.06}
                                strokeWidth="1"
                            />
                        </pattern>
                    </defs>

                    {/* Base grid */}
                    <rect width="400" height="230" fill="url(#locate-preview-grid)" />

                    {/* Green park zones */}
                    <rect
                        x="22"
                        y="20"
                        width="78"
                        height="48"
                        rx="10"
                        fill={isSat ? "#12352c" : "#2f9e6b"}
                        fillOpacity={isSat ? 0.55 : 0.12}
                    />
                    <rect
                        x="224"
                        y="112"
                        width="86"
                        height="54"
                        rx="12"
                        fill={isSat ? "#12352c" : "#2f9e6b"}
                        fillOpacity={isSat ? 0.55 : 0.11}
                    />

                    {/* River curve on east edge */}
                    <path
                        d="M 338 -10 C 322 58, 366 118, 344 240 L 410 240 L 410 -10 Z"
                        fill={isSat ? "#0f2d5c" : "#1b63ff"}
                        fillOpacity={isSat ? 0.65 : 0.13}
                    />
                    <path
                        d="M 338 -10 C 322 58, 366 118, 344 240"
                        fill="none"
                        stroke="#4f80ff"
                        strokeOpacity={isSat ? 0.55 : 0.35}
                        strokeWidth="2"
                    />

                    {/* Neighborhood building footprints */}
                    <g
                        fill={isSat ? "#1c2d4f" : "currentColor"}
                        fillOpacity={isSat ? 0.7 : 0.055}
                    >
                        <rect x="118" y="24" width="44" height="26" rx="4" />
                        <rect x="170" y="24" width="38" height="26" rx="4" />
                        <rect x="118" y="62" width="52" height="32" rx="4" />
                        <rect x="178" y="62" width="32" height="32" rx="4" />
                        <rect x="34" y="88" width="58" height="34" rx="4" />
                        <rect x="34" y="134" width="46" height="36" rx="4" />
                        <rect x="92" y="134" width="56" height="36" rx="4" />
                        <rect x="164" y="116" width="46" height="44" rx="4" />
                        <rect x="234" y="28" width="66" height="30" rx="4" />
                        <rect x="234" y="68" width="48" height="28" rx="4" />
                        <rect x="166" y="176" width="64" height="30" rx="4" />
                        <rect x="242" y="178" width="70" height="28" rx="4" />
                    </g>

                    {/* Secondary streets */}
                    <g
                        stroke={isSat ? "rgba(185, 208, 255, 0.28)" : "currentColor"}
                        strokeOpacity={isSat ? 1 : 0.14}
                        strokeWidth="4"
                        strokeLinecap="round"
                        fill="none"
                    >
                        <path d="M 0 78 L 336 78" />
                        <path d="M 0 166 L 348 166" />
                        <path d="M 106 0 L 106 230" />
                        <path d="M 218 0 L 218 230" />
                        <path d="M 298 0 L 316 230" />
                    </g>

                    {/* Primary avenues */}
                    <g
                        stroke={isSat ? "#4f80ff" : "#1b63ff"}
                        strokeOpacity={isSat ? 0.55 : 0.28}
                        strokeWidth="7"
                        strokeLinecap="round"
                        fill="none"
                    >
                        <path d="M -10 124 Q 145 104, 355 96" />
                        <path d="M 148 -10 Q 158 112, 268 240" />
                    </g>
                    <g
                        stroke={isSat ? "#dce7ff" : "#ffffff"}
                        strokeOpacity={isSat ? 0.35 : 0.65}
                        strokeWidth="2"
                        strokeDasharray="5 5"
                        fill="none"
                    >
                        <path d="M -10 124 Q 145 104, 355 96" />
                        <path d="M 148 -10 Q 158 112, 268 240" />
                    </g>

                    {/* Subtle map road labels */}
                    <g
                        fill={isSat ? "rgba(220,232,255,0.72)" : "currentColor"}
                        fillOpacity={isSat ? 1 : 0.45}
                        fontSize="8.5"
                        fontFamily="var(--font-mono-face), monospace"
                        letterSpacing="0.08em"
                    >
                        <text x="34" y="47">BOYRA PARK</text>
                        <text x="236" y="46">KDA AVE</text>
                        <text x="112" y="119">MAJID SARANI</text>
                        <text x="238" y="142">ROYAL MORE</text>
                        <text x="349" y="128" transform="rotate(82 349 128)">
                            RUPSHA
                        </text>
                    </g>
                </svg>

                {/* Clickable preset neighborhood nodes on the map */}
                {PRESETS.map((p, idx) => {
                    const active = details.presetId === p.id;
                    return (
                        <button
                            key={p.id}
                            type="button"
                            data-map-control
                            onClick={() => selectPreset(p, idx)}
                            style={{ left: `${p.x}%`, top: `${p.y}%` }}
                            className={`group absolute -translate-x-1/2 -translate-y-1/2 rounded-full p-1.5 focus:outline-none ${
                                active ? "z-10" : "z-1"
                            }`}
                            aria-label={`Preview ${p.shortLabel} spot`}
                        >
                            <span
                                className={`block h-2.5 w-2.5 rounded-full border transition-transform group-hover:scale-125 ${
                                    active
                                        ? "scale-0 opacity-0"
                                        : isSat
                                          ? "border-white/80 bg-brand-400/80"
                                          : "border-brand-600 bg-elev"
                                }`}
                            />
                        </button>
                    );
                })}

                {/* Active draggable GPS pin + accuracy halo */}
                <div
                    style={{ left: `${pos.x}%`, top: `${pos.y}%` }}
                    className={`pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-1/2 ${
                        dragging
                            ? ""
                            : "transition-[left,top] duration-500 ease-(--ease-fluid)"
                    }`}
                    aria-hidden
                >
                    {/* GPS accuracy radius circle */}
                    <span className="absolute left-1/2 top-1/2 h-14 w-14 -translate-x-1/2 -translate-y-1/2 rounded-full border border-brand-400/45 bg-brand-500/15" />

                    {/* Pin floating tag */}
                    <span
                        className={`absolute bottom-8 whitespace-nowrap rounded-lg border border-line bg-elev/95 px-2 py-0.5 font-mono text-[10px] font-medium text-body shadow-sm backdrop-blur-sm ${
                            pos.x < 30
                                ? "-left-2"
                                : pos.x > 70
                                  ? "-right-2"
                                  : "left-1/2 -translate-x-1/2"
                        }`}
                    >
                        {details.area} · ±{details.accuracyM}m
                    </span>

                    {/* MapLibre-style teardrop pin */}
                    <svg
                        viewBox="0 0 28 36"
                        className={`relative h-8 w-6 -translate-y-3 drop-shadow-md transition-transform ${
                            dragging ? "scale-115 -translate-y-4" : ""
                        }`}
                    >
                        <path
                            d="M14 1C7.1 1 1.5 6.6 1.5 13.5C1.5 22.4 14 34.5 14 34.5C14 34.5 26.5 22.4 26.5 13.5C26.5 6.6 20.9 1 14 1Z"
                            fill="#1b63ff"
                            stroke="#ffffff"
                            strokeWidth="2"
                        />
                        <circle cx="14" cy="13.5" r="4.5" fill="#ffffff" />
                    </svg>
                </div>

                {/* Floating bottom hint inside map */}
                <div className="pointer-events-none absolute inset-x-2 bottom-2 z-20 flex items-center justify-between gap-2">
                    <span className="truncate whitespace-nowrap rounded-md border border-line bg-elev/90 px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.1em] text-muted backdrop-blur-sm">
                        <span className="sm:hidden">Tap or drag pin</span>
                        <span className="max-sm:hidden">
                            Drag pin or tap anywhere
                        </span>
                    </span>
                    <span className="shrink-0 rounded-md border border-line bg-elev/90 px-2 py-0.5 font-mono text-[10px] text-brand-ink backdrop-blur-sm">
                        {details.plusCode}
                    </span>
                </div>
            </div>

            {/* Quick preset spot selector pills */}
            <div
                className="mt-2.5 flex items-center gap-1.5 overflow-x-auto pb-0.5 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                role="group"
                aria-label="Sample locations"
            >
                {PRESETS.map((p, idx) => {
                    const active = details.presetId === p.id;
                    return (
                        <button
                            key={p.id}
                            type="button"
                            onClick={() => selectPreset(p, idx)}
                            className={`shrink-0 rounded-lg border px-2.5 py-1 font-mono text-[11px] transition-colors ${
                                active
                                    ? "border-brand-500 bg-brand-500/12 font-semibold text-brand-ink"
                                    : "border-line bg-elev text-muted hover:border-brand-400/50 hover:text-body"
                            }`}
                        >
                            {p.shortLabel}
                        </button>
                    );
                })}
            </div>

            {/* Short details: shows what Locate extracts from your spot */}
            <div className="mt-2.5 space-y-2">
                {/* 1. GPS Lat / Long row */}
                <div className="flex items-center justify-between gap-2 rounded-xl border border-line bg-elev px-3 py-2">
                    <div className="min-w-0">
                        <p className="truncate font-mono text-[10px] uppercase tracking-[0.13em] text-muted">
                            <span className="max-sm:hidden">GPS coordinates</span>
                            <span className="sm:hidden">Lat / long</span> · ±
                            {details.accuracyM}m
                        </p>
                        <p className="truncate font-mono text-[13px] font-medium text-body">
                            {coordsText}
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={() => void copyValue("coords", coordsText)}
                        className="shrink-0 rounded-lg border border-line bg-surface px-2.5 py-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-body transition-colors hover:border-brand-400 hover:text-brand-ink"
                    >
                        {copiedTarget === "coords" ? (
                            <span className="text-signal">Copied</span>
                        ) : (
                            "Copy"
                        )}
                    </button>
                </div>

                {/* 2. Parsed checkout address fields */}
                <div className="rounded-xl border border-line bg-elev p-3">
                    <div className="flex items-center justify-between gap-2">
                        <p className="truncate font-mono text-[10px] uppercase tracking-[0.13em] text-muted">
                            <span className="max-sm:hidden">Checkout address preview</span>
                            <span className="sm:hidden">Checkout address</span>
                        </p>
                        <button
                            type="button"
                            onClick={() =>
                                void copyValue("address", fullAddressText)
                            }
                            className="shrink-0 whitespace-nowrap font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-brand-ink hover:underline"
                        >
                            {copiedTarget === "address"
                                ? "Copied all ✓"
                                : "Copy all"}
                        </button>
                    </div>

                    <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1.5 text-[12px]">
                        <div className="col-span-2 flex items-baseline justify-between gap-2 border-b border-line pb-1.5">
                            <dt className="font-mono text-[10px] uppercase tracking-[0.1em] text-muted">
                                Street
                            </dt>
                            <dd className="truncate font-medium text-body">
                                {details.road}
                            </dd>
                        </div>
                        <div className="min-w-0 pt-0.5">
                            <dt className="font-mono text-[10px] uppercase tracking-[0.1em] text-muted">
                                Area &amp; city
                            </dt>
                            <dd className="truncate font-medium text-body">
                                {details.area}, {details.city}
                            </dd>
                        </div>
                        <div className="min-w-0 pt-0.5 text-right">
                            <dt className="font-mono text-[10px] uppercase tracking-[0.1em] text-muted">
                                Postcode
                                <span className="max-sm:hidden"> · Country</span>
                            </dt>
                            <dd className="truncate font-mono text-[12px] font-medium text-body">
                                {details.postcode} · BD
                            </dd>
                        </div>
                    </dl>
                </div>
            </div>
        </div>
    );
}
