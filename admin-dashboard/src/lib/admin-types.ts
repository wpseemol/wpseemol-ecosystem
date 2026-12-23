/** Response shapes of backend-api `/v1/admin-dashboard/*`. */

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
  /** ISO alpha-2 ("ZZ" = unknown), sorted by visitors. */
  countries: CountryVisits[];
};

export type CountryVisits = { country: string; views: number; visitors: number; apps: Record<string, number> };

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

export type AdminUser = {
  id: string;
  email: string;
  name: string | null;
  username: string | null;
  image?: string | null;
  /** From ADMIN_EMAILS on the API. */
  role: "user" | "admin";
  disabledAt: string | null;
  createdAt: string;
  postCount: number;
};

export type Contact = {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  status: string;
  createdAt: string;
};

export type AdminPost = {
  id: string;
  title: string | null;
  body: string;
  createdAt: string;
  likeCount: number;
  commentCount: number;
  author: { id: string; email: string; name: string | null; username: string | null };
};

export type AdminComment = {
  id: string;
  body: string;
  createdAt: string;
  author: { email: string; name: string | null };
  post: { id: string; title: string | null };
};

export type AdFormat = "card" | "poster" | "banner" | "text";

export type Ad = {
  id: string;
  advertiser: string;
  kind: string;
  design: string;
  format: AdFormat;
  label: string | null;
  headline: string;
  body: string;
  cta: string;
  url: string;
  mediaUrl: string | null;
  active: boolean;
  createdAt: string;
};

export type AdsResponse = {
  ads: Ad[];
  total: number;
  page: number;
  pageSize: number;
  activeTotal: number;
  pageSizes: number[];
  byAdvertiser: Record<string, number>;
  byFormat: Partial<Record<AdFormat, number>>;
  options: { advertisers: string[]; kinds: string[]; designs: string[]; formats: AdFormat[] };
};

export type GamePlayerRow = {
  id: string;
  email: string;
  name: string | null;
  username: string | null;
  image: string | null;
};

export type AdminGame = {
  id: string;
  mode: "ai" | "pvp" | "ai_channel";
  status: "waiting" | "active" | "finished" | "abandoned";
  winner: string | null;
  aiPlaysAs: string | null;
  aiDifficulty: "easy" | "medium" | "hard" | null;
  board: ("" | "X" | "O")[];
  moves: number;
  playerX: GamePlayerRow | null;
  playerO: GamePlayerRow | null;
  shares: number;
  createdAt: string;
  updatedAt: string;
  finishedAt: string | null;
};

export type GamesResponse = {
  games: AdminGame[];
  total: number;
  page: number;
  pageSize: number;
  pages: number;
  summary: { byStatus: Record<string, number>; byMode: Record<string, number> };
};

export type GamesFilters = { page: number; pageSize: number; q: string; mode: string; status: string; difficulty: string };

export type AdsFilters = { page: number; pageSize: number; q: string; advertiser: string; format: string };

export type PlayerStatsRow = {
  player: GamePlayerRow;
  played: number;
  wins: number;
  losses: number;
  draws: number;
  aiWins: number;
  onlineWins: number;
  winRate: number;
  lastPlayedAt: string | null;
};

export type PlayersResponse = {
  players: PlayerStatsRow[];
  total: number;
  page: number;
  pageSize: number;
  pages: number;
};

export type PlayersFilters = { page: number; pageSize: number; q: string; sort: "wins" | "played" | "winRate" | "recent" };

type Bucket = { played: number; wins: number; losses: number; draws: number; winRate: number };

export type PlayerRecord = {
  overall: Bucket;
  vsAi: { easy: Bucket; medium: Bucket; hard: Bucket };
  online: Bucket;
  channel: Bucket;
  currentStreak: { kind: "win" | "loss" | "draw"; count: number } | null;
  bestWinStreak: number;
  fastestWin: number | null;
  hardUnbeaten: boolean;
  recent: ("win" | "loss" | "draw")[];
  firstPlayedAt: string | null;
  lastPlayedAt: string | null;
};

export type PlayerHistoryGame = {
  id: string;
  mode: "ai" | "pvp" | "ai_channel";
  aiDifficulty: "easy" | "medium" | "hard" | null;
  myMark: "X" | "O";
  outcome: "win" | "loss" | "draw" | null;
  board: ("" | "X" | "O")[];
  moves: number;
  opponent: { kind: "ai" | "player"; label: string };
  finishedAt: string;
};

export type PlayerDetail = {
  player: GamePlayerRow & { joinedAt: string };
  record: PlayerRecord;
  unfinished: number;
  recent: PlayerHistoryGame[];
};
