import { useMemo, useState } from "react";
import { geoCentroid, geoEqualEarth, geoPath } from "d3-geo";
import { feature } from "topojson-client";
import type { Feature, FeatureCollection, Geometry } from "geojson";
import type { GeometryCollection, Topology } from "topojson-specification";
import countries from "i18n-iso-countries";
import world from "world-atlas/countries-110m.json";
import { countryFlag, countryName } from "@/lib/countries";
import { APP_LABELS, formatNumber } from "@/lib/format";

export type MapDatum = { visitors: number; views: number; apps?: Record<string, number> };

const W = 960;
const H = 470;

type Shape = { id: string; d: string; c: [number, number] };

/** Country outlines projected once (Natural-Earth 1:110m, Antarctica dropped). */
const SHAPES: Shape[] = (() => {
  const topo = world as unknown as Topology<{ countries: GeometryCollection }>;
  const fc = feature(topo, topo.objects.countries) as unknown as FeatureCollection<Geometry, { name: string }>;
  const land = fc.features.filter((f) => String(f.id) !== "010");
  const projection = geoEqualEarth().fitExtent(
    [
      [4, 4],
      [W - 4, H - 4],
    ],
    { type: "FeatureCollection", features: land } as FeatureCollection,
  );
  const path = geoPath(projection);
  return land.map((f: Feature<Geometry, { name: string }>) => {
    const id = countries.numericToAlpha2(String(f.id).padStart(3, "0")) ?? `N${f.id}`;
    const c = projection(geoCentroid(f)) ?? [0, 0];
    return { id, d: path(f) ?? "", c: [c[0], c[1]] as [number, number] };
  });
})();

/**
 * Choropleth world map: darker = more visitors. Hover (or tap on phones) a
 * country for its numbers; the top countries pulse.
 */
export default function WorldMap({ data, highlight }: { data: Record<string, MapDatum>; highlight?: string | null }) {
  const [active, setActive] = useState<string | null>(null);
  const max = useMemo(() => Math.max(1, ...Object.values(data).map((d) => d.visitors)), [data]);
  const top = useMemo(
    () =>
      Object.entries(data)
        .filter(([k, d]) => k !== "ZZ" && d.visitors > 0)
        .sort((a, b) => b[1].visitors - a[1].visitors)
        .slice(0, 5)
        .map(([k]) => k),
    [data],
  );
  const shown = active ?? highlight ?? null;
  const shownShape = shown ? SHAPES.find((s) => s.id === shown) : undefined;
  const shownData = shown ? data[shown] : undefined;

  const fill = (id: string) => {
    const v = data[id]?.visitors ?? 0;
    if (!v) return "var(--map-empty)";
    const t = 0.18 + 0.82 * Math.sqrt(v / max);
    return `color-mix(in srgb, var(--brand-500) ${Math.round(t * 100)}%, var(--map-empty))`;
  };

  return (
    <div className="relative [--map-empty:color-mix(in_srgb,var(--c-muted)_16%,var(--c-surface))]">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="block h-auto w-full touch-manipulation select-none"
        role="img"
        aria-label="Visitors by country"
        onPointerLeave={(e) => e.pointerType === "mouse" && setActive(null)}
      >
        <g>
          {SHAPES.map((s) => (
            <path
              key={s.id}
              d={s.d}
              fill={fill(s.id)}
              stroke="var(--c-elev)"
              strokeWidth={shown === s.id ? 1.6 : 0.5}
              className="cursor-pointer transition-[fill,opacity] duration-200"
              opacity={shown && shown !== s.id ? 0.75 : 1}
              onPointerEnter={(e) => e.pointerType === "mouse" && setActive(s.id)}
              onClick={() => setActive((a) => (a === s.id ? null : s.id))}
            />
          ))}
        </g>
        {top.map((id, i) => {
          const s = SHAPES.find((x) => x.id === id);
          if (!s) return null;
          return (
            <g key={id} transform={`translate(${s.c[0]} ${s.c[1]})`} className="pointer-events-none">
              <circle r={i === 0 ? 9 : 7} fill="var(--brand-400)" opacity={0.35}>
                <animate attributeName="r" values={`${i === 0 ? 5 : 4};${i === 0 ? 16 : 12}`} dur="2.2s" begin={`${i * 0.35}s`} repeatCount="indefinite" />
                <animate attributeName="opacity" values="0.5;0" dur="2.2s" begin={`${i * 0.35}s`} repeatCount="indefinite" />
              </circle>
              <circle r={i === 0 ? 4 : 3} fill="var(--brand-300)" stroke="var(--c-elev)" strokeWidth={1.5} />
            </g>
          );
        })}
      </svg>

      {shown ? (
        <div
          className="pointer-events-none absolute z-10 hidden min-w-44 rounded-xl sm:block border border-line bg-elev/95 px-3 py-2.5 text-xs shadow-xl backdrop-blur"
          style={
            shownShape
              ? {
                  left: `${(shownShape.c[0] / W) * 100}%`,
                  top: `${(shownShape.c[1] / H) * 100}%`,
                  transform: `translate(${shownShape.c[0] > W * 0.6 ? "calc(-100% - 12px)" : "12px"}, -50%)`,
                }
              : { left: 8, top: 8 }
          }
        >
          <p className="flex items-center gap-2 text-sm font-semibold text-body">
            <span className="text-base leading-none">{countryFlag(shown)}</span>
            {countryName(shown)}
          </p>
          <div className="mt-1.5 grid grid-cols-2 gap-x-4 gap-y-0.5 text-muted">
            <span>Visitors</span>
            <span className="text-right font-mono text-body">{formatNumber(shownData?.visitors ?? 0)}</span>
            <span>Page views</span>
            <span className="text-right font-mono text-body">{formatNumber(shownData?.views ?? 0)}</span>
          </div>
          {shownData?.apps && Object.keys(shownData.apps).length ? (
            <div className="mt-2 border-t border-line pt-1.5">
              {Object.entries(shownData.apps)
                .sort((a, b) => b[1] - a[1])
                .slice(0, 4)
                .map(([app, n]) => (
                  <p key={app} className="flex justify-between gap-3 text-muted">
                    <span>{APP_LABELS[app] ?? app}</span>
                    <span className="font-mono text-body">{formatNumber(n)}</span>
                  </p>
                ))}
            </div>
          ) : null}
        </div>
      ) : null}

      {shown ? (
        <div className="mt-1 flex items-center gap-3 rounded-lg bg-elev px-3 py-2 text-xs sm:hidden">
          <span className="text-lg leading-none">{countryFlag(shown)}</span>
          <span className="min-w-0 flex-1 truncate font-semibold text-body">{countryName(shown)}</span>
          <span className="text-muted">
            <span className="font-mono text-body">{formatNumber(shownData?.visitors ?? 0)}</span> visitors
          </span>
        </div>
      ) : null}

      <div className="pointer-events-none absolute top-1 left-1 flex items-center gap-2 rounded-lg bg-elev/80 px-2 py-1 text-2xs text-muted backdrop-blur sm:top-auto sm:bottom-1">
        <span>0</span>
        <span className="h-1.5 w-16 rounded-full bg-linear-to-r from-(--map-empty) to-brand-500 sm:w-24" />
        <span className="font-mono">{formatNumber(max)}</span>
      </div>
    </div>
  );
}
