/** Response shapes of backend-api `/v1/admin/*`. */

export type StatsResponse = {
  stats: {
    users: number;
    admins: number;
    disabled: number;
    newUsers7d: number;
    posts: number;
    comments: number;
    contacts: number;
    contacts7d: number;
    ads: number;
    activeAds: number;
    places: number;
    games: number;
  };
  signups: { date: string; count: number }[];
  recentContacts: { id: string; name: string; subject: string | null; createdAt: string }[];
};

export type AppVisits = { views: number; visitors: number; todayViews: number; todayVisitors: number };

export type VisitsResponse = {
  days: number;
  apps: Record<string, AppVisits>;
  series: { date: string; views: number; visitors: number }[];
  topPages: { app: string; path: string; views: number }[];
};

export type UsageResponse = {
  limits: { dbBytes: number; storageBytes: number };
  db: { bytes: number | null; tables: { name: string; bytes: number; rows: number }[]; error?: string };
  storage: {
    driver: "local" | "s3";
    bytes: number;
    objects: number;
    folders: { name: string; bytes: number; objects: number }[];
    truncated: boolean;
    measuredAt: string;
    error?: string;
  };
};
