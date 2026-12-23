import { Router } from "express";
import { prisma } from "@/db";
import { TRACKED_APPS } from "@/routes/v1/track";

const router: Router = Router();

/** GET /v1/admin-dashboard/visits?days=7|30|90 — visitors + page views per app. */
router.get("/visits", async (req, res) => {
  try {
    const days = [7, 30, 90].includes(Number(req.query.days)) ? Number(req.query.days) : 30;
    const since = new Date();
    since.setUTCHours(0, 0, 0, 0);
    since.setUTCDate(since.getUTCDate() - (days - 1));
    const today = new Date().toISOString().slice(0, 10);

    const [rows, paths, countryRows] = await Promise.all([
      prisma.siteVisitDay.findMany({ where: { day: { gte: since } } }),
      prisma.siteVisitPath.groupBy({
        by: ["app", "path"],
        where: { day: { gte: since } },
        _sum: { views: true },
        orderBy: { _sum: { views: "desc" } },
        take: 15,
      }),
      prisma.siteVisitCountry.groupBy({
        by: ["country", "app"],
        where: { day: { gte: since } },
        _sum: { views: true, visitors: true },
      }),
    ]);

    const byCountry = new Map<string, { country: string; views: number; visitors: number; apps: Record<string, number> }>();
    for (const r of countryRows) {
      const c = byCountry.get(r.country) ?? { country: r.country, views: 0, visitors: 0, apps: {} };
      c.views += r._sum.views ?? 0;
      c.visitors += r._sum.visitors ?? 0;
      c.apps[r.app] = (c.apps[r.app] ?? 0) + (r._sum.visitors ?? 0);
      byCountry.set(r.country, c);
    }
    const countries = [...byCountry.values()].sort((a, b) => b.visitors - a.visitors || b.views - a.views).slice(0, 60);

    const series = Array.from({ length: days }, (_, i) => {
      const d = new Date(since);
      d.setUTCDate(since.getUTCDate() + i);
      return { date: d.toISOString().slice(0, 10), views: 0, visitors: 0 };
    });
    const byDate = new Map(series.map((s) => [s.date, s]));
    const apps = Object.fromEntries(
      TRACKED_APPS.map((a) => [a, { views: 0, visitors: 0, todayViews: 0, todayVisitors: 0 }]),
    ) as Record<string, { views: number; visitors: number; todayViews: number; todayVisitors: number }>;

    for (const r of rows) {
      const date = r.day.toISOString().slice(0, 10);
      const point = byDate.get(date);
      if (point) {
        point.views += r.views;
        point.visitors += r.visitors;
      }
      const a = (apps[r.app] ??= { views: 0, visitors: 0, todayViews: 0, todayVisitors: 0 });
      a.views += r.views;
      a.visitors += r.visitors;
      if (date === today) {
        a.todayViews += r.views;
        a.todayVisitors += r.visitors;
      }
    }

    res.json({
      ok: true,
      days,
      apps,
      series,
      topPages: paths.map((p) => ({ app: p.app, path: p.path, views: p._sum.views ?? 0 })),
      countries,
    });
  } catch (err) {
    console.error("[admin/visits]", err);
    res.status(500).json({ ok: false, error: "Could not load visits." });
  }
});

export default router;
