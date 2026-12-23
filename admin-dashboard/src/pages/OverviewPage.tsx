import { Link } from "react-router-dom";
import { ArrowRight, Database, Eye, HardDrive, Mail, MessageSquare, UserPlus, Users } from "lucide-react";
import { errorMessage, useStatsQuery, useUsageQuery, useVisitsQuery } from "@/store/api";
import { useAppSelector } from "@/store";
import { RangeTabs } from "@/components/RangeTabs";
import { APP_LABELS, formatNumber, timeAgo } from "@/lib/format";
import { ErrorNote, PageHeader } from "@/components/layout/AppShell";
import { CountryMapCard } from "@/components/CountryMapCard";
import { StatCard } from "@/components/StatCard";
import { UsageMeter } from "@/components/UsageMeter";
import { AreaChart, BarList } from "@/components/charts";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/misc";

export function OverviewPage() {
  const days = useAppSelector((s) => s.ui.visitDays);
  const stats = useStatsQuery();
  const visits = useVisitsQuery(days);
  const usage = useUsageQuery();

  const s = stats.data?.stats;
  const v = visits.data;
  const apps = v ? Object.entries(v.apps) : [];
  const total = apps.reduce(
    (acc, [, a]) => ({
      views: acc.views + a.views,
      visitors: acc.visitors + a.visitors,
      todayVisitors: acc.todayVisitors + a.todayVisitors,
    }),
    { views: 0, visitors: 0, todayVisitors: 0 },
  );
  const error = errorMessage(stats.error) || errorMessage(visits.error) || errorMessage(usage.error);

  return (
    <>
      <PageHeader
        title="Overview"
        description="Visitors, members and free-tier usage across every wpseemol project."
        actions={<RangeTabs />}
      />
      <ErrorNote>{error}</ErrorNote>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard
          label={`Visitors · ${days}d`}
          icon={Eye}
          loading={!v}
          value={formatNumber(total.visitors)}
          hint={`${formatNumber(total.todayVisitors)} today · ${formatNumber(total.views)} views`}
        />
        <StatCard
          label="Members"
          icon={Users}
          loading={!s}
          value={formatNumber(s?.users)}
          hint={s ? `+${s.newUsers7d} this week` : undefined}
        />
        <StatCard
          label="Social posts"
          icon={MessageSquare}
          loading={!s}
          value={formatNumber(s?.posts)}
          hint={s ? `${formatNumber(s.comments)} comments` : undefined}
        />
        <StatCard
          label="Messages"
          icon={Mail}
          loading={!s}
          value={formatNumber(s?.contacts)}
          hint={s ? `${s.contacts7d} this week` : undefined}
        />
      </div>

      <CountryMapCard className="mt-3 sm:mt-4" countries={v?.countries} apps={apps.map(([a]) => a)} days={days} />

      <div className="mt-3 grid gap-3 sm:mt-4 sm:gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Traffic</CardTitle>
            <CardDescription>All projects, last {days} days</CardDescription>
            <CardAction>
              <Button asChild variant="ghost" size="sm">
                <Link to="/analytics">
                  Details <ArrowRight />
                </Link>
              </Button>
            </CardAction>
          </CardHeader>
          <CardContent>
            {v ? (
              <AreaChart
                height={220}
                data={v.series}
                keys={[
                  { key: "views", label: "Page views", color: "var(--brand-300)" },
                  { key: "visitors", label: "Visitors", color: "var(--brand-600)" },
                ]}
              />
            ) : (
              <Skeleton className="h-56 w-full" />
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Free-tier usage</CardTitle>
            <CardDescription>Database and file storage</CardDescription>
            <CardAction>
              <Button asChild variant="ghost" size="sm">
                <Link to="/usage">
                  Details <ArrowRight />
                </Link>
              </Button>
            </CardAction>
          </CardHeader>
          <CardContent className="flex flex-col gap-6">
            <UsageMeter
              label="Database"
              icon={Database}
              loading={!usage.data}
              used={usage.data?.db.bytes}
              limit={usage.data?.limits.dbBytes ?? 1}
            />
            <UsageMeter
              label="File storage"
              icon={HardDrive}
              loading={!usage.data}
              used={usage.data?.storage.bytes}
              limit={usage.data?.limits.storageBytes ?? 1}
              note={usage.data ? `${formatNumber(usage.data.storage.objects)} files` : undefined}
            />
          </CardContent>
        </Card>
      </div>

      <div className="mt-3 grid gap-3 sm:mt-4 sm:gap-4 md:grid-cols-2 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Visitors by project</CardTitle>
            <CardDescription>Unique visitors, {days} days</CardDescription>
          </CardHeader>
          <CardContent>
            {v ? (
              <BarList
                items={apps
                  .map(([app, a]) => ({ label: APP_LABELS[app] ?? app, value: a.visitors, hint: `${a.todayVisitors} today` }))
                  .sort((a, b) => b.value - a.value)}
              />
            ) : (
              <Skeleton className="h-48 w-full" />
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>New members</CardTitle>
            <CardDescription>Sign-ups per day, 14 days</CardDescription>
          </CardHeader>
          <CardContent>
            {stats.data ? (
              <AreaChart height={200} data={stats.data.signups} keys={[{ key: "count", label: "Sign-ups", color: "var(--signal)" }]} />
            ) : (
              <Skeleton className="h-48 w-full" />
            )}
          </CardContent>
        </Card>

        <Card className="md:col-span-2 lg:col-span-1">
          <CardHeader>
            <CardTitle>Latest messages</CardTitle>
            <CardDescription>From the wpseemol contact form</CardDescription>
            <CardAction>
              <Button asChild variant="ghost" size="sm">
                <Link to="/contacts">
                  All <ArrowRight />
                </Link>
              </Button>
            </CardAction>
          </CardHeader>
          <CardContent>
            {!stats.data ? (
              <Skeleton className="h-48 w-full" />
            ) : stats.data.recentContacts.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted">No messages yet.</p>
            ) : (
              <ul className="flex flex-col divide-y divide-line">
                {stats.data.recentContacts.map((c) => (
                  <li key={c.id} className="flex items-start gap-3 py-2.5 first:pt-0 last:pb-0">
                    <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-full bg-surface text-muted">
                      <UserPlus className="size-3.5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{c.name}</span>
                      <span className="block truncate text-xs text-muted">{c.subject || "No subject"}</span>
                    </span>
                    <span className="shrink-0 text-xs text-muted">{timeAgo(c.createdAt)}</span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}
