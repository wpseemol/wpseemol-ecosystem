import { useState } from "react";
import { AlertTriangle, Database, FolderOpen, HardDrive, RefreshCw } from "lucide-react";
import { useApi } from "@/lib/use-api";
import type { UsageResponse } from "@/lib/admin-types";
import { formatBytes, formatNumber, percent, timeAgo } from "@/lib/format";
import { ErrorNote, PageHeader } from "@/components/layout/AppShell";
import { UsageMeter } from "@/components/UsageMeter";
import { BarList } from "@/components/charts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/misc";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export function UsagePage() {
  const [fresh, setFresh] = useState(0);
  const { data, error, loading } = useApi<UsageResponse>(fresh ? `/v1/admin/usage?fresh=1&n=${fresh}` : "/v1/admin/usage");

  const dbPct = data ? percent(data.db.bytes ?? 0, data.limits.dbBytes) : 0;
  const stPct = data ? percent(data.storage.bytes, data.limits.storageBytes) : 0;
  const warn = Math.max(dbPct, stPct) >= 70;

  return (
    <>
      <PageHeader
        title="Database & storage"
        description="How much of the free tier is used. Limits come from USAGE_DB_LIMIT_MB / USAGE_STORAGE_LIMIT_MB on the API."
        actions={
          <Button variant="outline" onClick={() => setFresh((n) => n + 1)} disabled={loading}>
            <RefreshCw className={loading ? "animate-spin" : undefined} />
            Measure now
          </Button>
        }
      />
      <ErrorNote>{error}</ErrorNote>

      {warn ? (
        <div className="mb-4 flex items-start gap-3 rounded-card border border-warning/40 bg-warning/10 px-4 py-3 text-sm">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" />
          <p>
            You are above 70% of a free-tier limit. Clean up old data / files or plan an upgrade before it fills up.
          </p>
        </div>
      ) : null}

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Database className="size-4 text-muted" /> PostgreSQL database
            </CardTitle>
            <CardDescription>Total size of the database (tables + indexes)</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {data?.db.error ? <ErrorNote>{data.db.error}</ErrorNote> : null}
            <div className="font-display text-3xl font-semibold tracking-tight">
              {data ? formatBytes(data.db.bytes) : <Skeleton className="h-9 w-28" />}
            </div>
            <UsageMeter
              label="Used"
              icon={Database}
              loading={!data}
              used={data?.db.bytes}
              limit={data?.limits.dbBytes ?? 1}
              note={data ? `${formatBytes(Math.max(0, data.limits.dbBytes - (data.db.bytes ?? 0)))} left` : undefined}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <HardDrive className="size-4 text-muted" /> File storage
              {data ? <Badge variant="secondary">{data.storage.driver === "s3" ? "Cloudflare R2" : "Local disk"}</Badge> : null}
            </CardTitle>
            <CardDescription>
              Uploaded images
              {data ? ` · measured ${timeAgo(data.storage.measuredAt)} (cached 10 min)` : ""}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {data?.storage.error ? <ErrorNote>{data.storage.error}</ErrorNote> : null}
            <div className="font-display text-3xl font-semibold tracking-tight">
              {data ? formatBytes(data.storage.bytes) : <Skeleton className="h-9 w-28" />}
              {data ? (
                <span className="ml-2 align-middle font-sans text-sm font-normal text-muted">
                  {formatNumber(data.storage.objects)} files{data.storage.truncated ? "+" : ""}
                </span>
              ) : null}
            </div>
            <UsageMeter
              label="Used"
              icon={HardDrive}
              loading={!data}
              used={data?.storage.bytes}
              limit={data?.limits.storageBytes ?? 1}
              note={data ? `${formatBytes(Math.max(0, data.limits.storageBytes - data.storage.bytes))} left` : undefined}
            />
          </CardContent>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-5">
        <Card className="xl:col-span-3">
          <CardHeader>
            <CardTitle>Biggest tables</CardTitle>
            <CardDescription>Size includes indexes; rows are Postgres estimates</CardDescription>
          </CardHeader>
          <CardContent className="px-2 sm:px-3">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Table</TableHead>
                  <TableHead className="text-right">Rows</TableHead>
                  <TableHead className="text-right">Size</TableHead>
                  <TableHead className="hidden w-32 sm:table-cell">Share</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {!data
                  ? Array.from({ length: 6 }, (_, i) => (
                      <TableRow key={i}>
                        <TableCell colSpan={4}>
                          <Skeleton className="h-5 w-full" />
                        </TableCell>
                      </TableRow>
                    ))
                  : data.db.tables.map((t) => {
                      const share = percent(t.bytes, data.db.bytes ?? 0);
                      return (
                        <TableRow key={t.name}>
                          <TableCell className="font-mono text-xs">{t.name}</TableCell>
                          <TableCell className="text-right font-mono text-xs text-muted">{formatNumber(t.rows)}</TableCell>
                          <TableCell className="text-right font-mono text-xs">{formatBytes(t.bytes)}</TableCell>
                          <TableCell className="hidden sm:table-cell">
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface">
                              <div className="h-full rounded-full bg-brand-500" style={{ width: `${share}%` }} />
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FolderOpen className="size-4 text-muted" /> Storage by folder
            </CardTitle>
            <CardDescription>Upload kinds (user-images, blog-images, …)</CardDescription>
          </CardHeader>
          <CardContent>
            {data ? (
              <BarList
                format={formatBytes}
                empty="No uploaded files yet."
                items={data.storage.folders.map((f) => ({
                  label: f.name,
                  value: f.bytes,
                  hint: `${formatNumber(f.objects)} files`,
                }))}
              />
            ) : (
              <Skeleton className="h-48 w-full" />
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}
