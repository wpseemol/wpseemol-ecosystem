import { lazy, Suspense, useMemo, useState } from "react";
import { Globe2 } from "lucide-react";
import type { CountryVisits } from "@/lib/admin-types";
import { countryFlag, countryName } from "@/lib/countries";
import { APP_LABELS, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/misc";
import type { MapDatum } from "@/components/WorldMap";

const WorldMap = lazy(() => import("@/components/WorldMap"));

/**
 * "Where visitors come from": world map + ranked country list, filterable by
 * project. On phones the map sits on top and the list scrolls under it.
 */
export function CountryMapCard({
  countries,
  apps,
  days,
  className,
}: {
  countries: CountryVisits[] | undefined;
  apps: string[];
  days: number;
  className?: string;
}) {
  const [app, setApp] = useState<string>("all");
  const [hover, setHover] = useState<string | null>(null);

  const rows = useMemo(() => {
    if (!countries) return [];
    const list = countries.map((c) =>
      app === "all" ? c : { ...c, visitors: c.apps[app] ?? 0, views: 0, apps: { [app]: c.apps[app] ?? 0 } },
    );
    return list.filter((c) => c.visitors > 0).sort((a, b) => b.visitors - a.visitors);
  }, [countries, app]);

  const data = useMemo(() => {
    const out: Record<string, MapDatum> = {};
    for (const r of rows) out[r.country] = { visitors: r.visitors, views: r.views, apps: r.apps };
    return out;
  }, [rows]);

  const total = rows.reduce((n, r) => n + r.visitors, 0);
  const known = rows.filter((r) => r.country !== "ZZ").length;

  return (
    <Card className={cn("gap-4", className)}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Globe2 className="size-4 text-brand-ink" /> Where visitors come from
        </CardTitle>
        <CardDescription>
          {countries ? `${formatNumber(total)} visitors from ${known} ${known === 1 ? "country" : "countries"} · ${days} days` : "Loading…"}
        </CardDescription>
        <CardAction className="hidden sm:block">
          <span className="rounded-full border border-line bg-surface px-2.5 py-1 font-mono text-2xs text-muted">LIVE · prod only</span>
        </CardAction>
      </CardHeader>

      <div className="-mt-1 flex gap-1.5 overflow-x-auto px-5 pb-1 scrollbar-none">
        {["all", ...apps].map((a) => (
          <button
            key={a}
            type="button"
            onClick={() => setApp(a)}
            className={cn(
              "h-8 shrink-0 rounded-full border px-3 text-xs font-medium transition-colors",
              app === a
                ? "border-brand-500 bg-brand-500 text-white"
                : "border-line bg-surface text-muted hover:text-body",
            )}
          >
            {a === "all" ? "All projects" : (APP_LABELS[a] ?? a)}
          </button>
        ))}
      </div>

      <CardContent className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_18rem] lg:items-start">
        <div className="overflow-hidden rounded-xl border border-line bg-surface/50 p-1 sm:p-2">
          {countries ? (
            <Suspense fallback={<Skeleton className="aspect-2/1 w-full" />}>
              <WorldMap data={data} highlight={hover} />
            </Suspense>
          ) : (
            <Skeleton className="aspect-2/1 w-full" />
          )}
        </div>

        <div className="min-w-0">
          <p className="mb-2 font-mono text-2xs tracking-wider text-muted uppercase">Top countries</p>
          {!countries ? (
            <Skeleton className="h-56 w-full" />
          ) : rows.length === 0 ? (
            <p className="rounded-xl border border-dashed border-line px-4 py-8 text-center text-sm text-muted">
              No visits yet. Countries appear once the production sites get traffic.
            </p>
          ) : (
            <ol className="flex max-h-80 flex-col gap-1 overflow-y-auto pr-1 scrollbar-thin">
              {rows.slice(0, 20).map((r, i) => {
                const share = total ? (r.visitors / total) * 100 : 0;
                return (
                  <li
                    key={r.country}
                    onPointerEnter={() => setHover(r.country)}
                    onPointerLeave={() => setHover(null)}
                    className="group relative overflow-hidden rounded-lg px-2.5 py-2 hover:bg-surface"
                  >
                    <div className="flex items-center gap-2.5 text-sm">
                      <span className="w-4 text-right font-mono text-2xs text-muted">{i + 1}</span>
                      <span className="text-lg leading-none">{countryFlag(r.country)}</span>
                      <span className="min-w-0 flex-1 truncate font-medium">{countryName(r.country)}</span>
                      <span className="font-mono text-xs">{formatNumber(r.visitors)}</span>
                      <span className="w-10 text-right font-mono text-2xs text-muted">{share.toFixed(share < 10 ? 1 : 0)}%</span>
                    </div>
                    <div className="mt-1.5 ml-6.5 h-1 overflow-hidden rounded-full bg-surface group-hover:bg-elev">
                      <div className="h-full rounded-full bg-brand-500" style={{ width: `${share}%` }} />
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
