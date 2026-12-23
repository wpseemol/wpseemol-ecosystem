import { useState } from "react";
import { Eye, MousePointerClick, RefreshCw, TrendingUp, UserRound } from "lucide-react";
import { useApi } from "@/lib/use-api";
import type { VisitsResponse } from "@/lib/admin-types";
import { APP_LABELS, formatNumber, shortDate } from "@/lib/format";
import { ErrorNote, PageHeader } from "@/components/layout/AppShell";
import { StatCard } from "@/components/StatCard";
import { AreaChart } from "@/components/charts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/misc";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

const RANGES = ["7", "30", "90"] as const;

export function AnalyticsPage() {
  const [days, setDays] = useState<(typeof RANGES)[number]>("30");
  const { data, error, loading, reload } = useApi<VisitsResponse>(`/v1/admin/visits?days=${days}`);

  const apps = data ? Object.entries(data.apps).sort((a, b) => b[1].visitors - a[1].visitors) : [];
  const total = apps.reduce(
    (t, [, a]) => ({
      views: t.views + a.views,
      visitors: t.visitors + a.visitors,
      todayViews: t.todayViews + a.todayViews,
      todayVisitors: t.todayVisitors + a.todayVisitors,
    }),
    { views: 0, visitors: 0, todayViews: 0, todayVisitors: 0 },
  );
  const busiest = data?.series.reduce((m, p) => (p.visitors > m.visitors ? p : m), data.series[0]);

  return (
    <>
      <PageHeader
        title="Visitors"
        description="Anonymous page views from every production site. No cookies; bots are skipped."
        actions={
          <>
            <Tabs value={days} onValueChange={(v) => setDays(v as typeof days)}>
              <TabsList>
                {RANGES.map((r) => (
                  <TabsTrigger key={r} value={r}>
                    {r} days
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
            <Button variant="outline" size="icon" onClick={reload} disabled={loading} title="Refresh">
              <RefreshCw className={loading ? "animate-spin" : undefined} />
              <span className="sr-only">Refresh</span>
            </Button>
          </>
        }
      />
      <ErrorNote>{error}</ErrorNote>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Visitors today" icon={UserRound} loading={!data} value={formatNumber(total.todayVisitors)} />
        <StatCard label="Page views today" icon={MousePointerClick} loading={!data} value={formatNumber(total.todayViews)} />
        <StatCard
          label={`Visitors · ${days} days`}
          icon={Eye}
          loading={!data}
          value={formatNumber(total.visitors)}
          hint={`${formatNumber(total.views)} page views`}
        />
        <StatCard
          label="Busiest day"
          icon={TrendingUp}
          loading={!data}
          value={formatNumber(busiest?.visitors ?? 0)}
          hint={busiest && busiest.visitors > 0 ? shortDate(busiest.date, true) : "No visits yet"}
        />
      </div>

      <Card className="mt-4">
        <CardHeader>
          <CardTitle>Daily traffic</CardTitle>
          <CardDescription>All projects combined. A visitor is counted once per site per day.</CardDescription>
        </CardHeader>
        <CardContent>
          {data ? (
            <AreaChart
              height={260}
              data={data.series}
              keys={[
                { key: "views", label: "Page views", color: "var(--brand-300)" },
                { key: "visitors", label: "Visitors", color: "var(--brand-600)" },
              ]}
            />
          ) : (
            <Skeleton className="h-64 w-full" />
          )}
        </CardContent>
      </Card>

      <div className="mt-4 grid gap-4 xl:grid-cols-5">
        <Card className="xl:col-span-3">
          <CardHeader>
            <CardTitle>By project</CardTitle>
            <CardDescription>Today and the selected range</CardDescription>
          </CardHeader>
          <CardContent className="px-2 sm:px-3">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Project</TableHead>
                  <TableHead className="text-right">Today</TableHead>
                  <TableHead className="text-right">Visitors</TableHead>
                  <TableHead className="text-right">Views</TableHead>
                  <TableHead className="text-right">Share</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {!data
                  ? Array.from({ length: 6 }, (_, i) => (
                      <TableRow key={i}>
                        <TableCell colSpan={5}>
                          <Skeleton className="h-5 w-full" />
                        </TableCell>
                      </TableRow>
                    ))
                  : apps.map(([app, a]) => (
                      <TableRow key={app}>
                        <TableCell className="font-medium">{APP_LABELS[app] ?? app}</TableCell>
                        <TableCell className="text-right font-mono text-xs">{formatNumber(a.todayVisitors)}</TableCell>
                        <TableCell className="text-right font-mono text-xs">{formatNumber(a.visitors)}</TableCell>
                        <TableCell className="text-right font-mono text-xs text-muted">{formatNumber(a.views)}</TableCell>
                        <TableCell className="text-right">
                          <Badge variant="secondary">
                            {total.visitors ? Math.round((a.visitors / total.visitors) * 100) : 0}%
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle>Top pages</CardTitle>
            <CardDescription>Most viewed paths (ids grouped as :id)</CardDescription>
          </CardHeader>
          <CardContent className="px-2 sm:px-3">
            {!data ? (
              <Skeleton className="h-64 w-full" />
            ) : data.topPages.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted">No page views yet. Visits show up once the production sites get traffic.</p>
            ) : (
              <Table>
                <TableBody>
                  {data.topPages.map((p) => (
                    <TableRow key={`${p.app}${p.path}`}>
                      <TableCell className="max-w-0 w-full">
                        <span className="block truncate font-mono text-xs">{p.path}</span>
                        <span className="text-xs text-muted">{APP_LABELS[p.app] ?? p.app}</span>
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs">{formatNumber(p.views)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}
