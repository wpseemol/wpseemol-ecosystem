/** Live wpseemol ecosystem destinations used as ad inventory. */

export type AdProjectId =
  | "wpseemol"
  | "tictactoe"
  | "locate"
  | "sudoku"
  | "social"
  | "photoshop"
  | "admin"
  | "api";

export type AdProject = {
  id: AdProjectId;
  name: string;
  kind: "tool" | "portfolio" | "package" | "hire";
  hostKey: string;
  fallbackHost: string;
  paths: { path: string; label: string }[];
  hooks: string[];
  bodies: string[];
  ctas: string[];
  media?: string[];
};

function stripSlash(url: string) {
  return url.replace(/\/+$/, "");
}

function envUrl(key: string, fallback: string) {
  const v = process.env[key]?.trim();
  return stripSlash(v || fallback);
}

export function projectBaseUrl(p: AdProject): string {
  return envUrl(p.hostKey, p.fallbackHost);
}

/** All running products — ads rotate across these. */
export function adProjects(): AdProject[] {
  return [
    {
      id: "wpseemol",
      name: "wpSeemol",
      kind: "portfolio",
      hostKey: "NEXT_PUBLIC_WPSEEMOL_URL",
      fallbackHost: "https://www.wpseemol.site",
      paths: [
        { path: "/", label: "Home" },
        { path: "/tools", label: "Tools" },
        { path: "/projects", label: "Projects" },
        { path: "/about", label: "About" },
        { path: "/contact", label: "Contact" },
      ],
      hooks: [
        "Seemol Chakroborti — full-stack",
        "Portfolio that ships products",
        "Khulna → web products",
        "Built with Next.js & APIs",
        "See real client work",
        "5+ years of shipping",
      ],
      bodies: [
        "Games, maps, social, studio — one ecosystem.",
        "Case-style projects and live tools.",
        "Hire for MVP, API, or multi-app suites.",
        "Signal Blue brand · product-minded builds.",
      ],
      ctas: ["Visit site", "Browse tools", "See projects", "About Seemol"],
    },
    {
      id: "tictactoe",
      name: "Tic-Tac-Toe Arena",
      kind: "tool",
      hostKey: "NEXT_PUBLIC_TICTACTOE_URL",
      fallbackHost: "https://tictactoe.wpseemol.site",
      paths: [
        { path: "/", label: "Arena" },
        { path: "/play/ai", label: "vs AI" },
        { path: "/play/online", label: "Online" },
        { path: "/play/ai-channel", label: "AI Channel" },
        { path: "/friends", label: "Friends" },
      ],
      hooks: [
        "Play vs AI — Easy · Medium · Hard",
        "Online duels with friends",
        "AI Channel shared tables",
        "Undo · redo · rematch",
        "Your move in the arena",
        "Challenge a friend today",
      ],
      bodies: [
        "Google login · match notes · recent games.",
        "Perfect Hard mode or casual Easy slips.",
        "Live thinking indicator + win moments.",
        "Build a roster, then challenge online.",
      ],
      ctas: ["Play now", "vs AI", "Go online", "Find friends", "Open arena"],
      media: [
        "/ads/arena-board.svg",
        "/ads/sudoku-pulse.svg",
      ],
    },
    {
      id: "locate",
      name: "Locate",
      kind: "tool",
      hostKey: "NEXT_PUBLIC_LOCATE_URL",
      fallbackHost: "https://locate.wpseemol.site",
      paths: [
        { path: "/", label: "Map" },
        { path: "/share", label: "Share" },
      ],
      hooks: [
        "Drop a live map pin",
        "Share delivery coords fast",
        "Copy address fields in one tap",
        "Hand off a location link",
        "Pin · share · done",
      ],
      bodies: [
        "Live map pin for drivers and meetups.",
        "Share precise coords without the chat mess.",
        "Built for logistics-style handoffs.",
      ],
      ctas: ["Open Locate", "Drop a pin", "Share map"],
      media: ["/ads/locate-pin.svg"],
    },
    {
      id: "sudoku",
      name: "Sudoku",
      kind: "tool",
      hostKey: "NEXT_PUBLIC_SUDOKU_URL",
      fallbackHost: "https://sudoku.wpseemol.site",
      paths: [
        { path: "/", label: "Play" },
        { path: "/leaderboard", label: "Winners" },
      ],
      hooks: [
        "Sudoku — monthly winners",
        "Easy → Hard climb",
        "First-solver patterns",
        "3-mistake destroy mode",
        "Beat today's board",
      ],
      bodies: [
        "Competitive grids with climb difficulty.",
        "Track wins and keep your streak.",
        "Clean board · sharp focus.",
      ],
      ctas: ["Play Sudoku", "Climb Hard", "See winners"],
      media: ["/ads/sudoku-pulse.svg"],
    },
    {
      id: "social",
      name: "Social",
      kind: "tool",
      hostKey: "NEXT_PUBLIC_SOCIAL_URL",
      fallbackHost: "https://social.wpseemol.site",
      paths: [
        { path: "/", label: "Feed" },
        { path: "/friends", label: "Friends" },
      ],
      hooks: [
        "Social — posts, likes, comments",
        "Lean feed · same Google login",
        "Share a moment with the suite",
        "Friends graph across apps",
      ],
      bodies: [
        "Lightweight social on the wpseemol account.",
        "Posts, likes, comments — no clutter.",
        "Connect once, use everywhere.",
      ],
      ctas: ["Open Social", "View feed", "Connect"],
    },
    {
      id: "photoshop",
      name: "Online Photoshop",
      kind: "tool",
      hostKey: "NEXT_PUBLIC_PHOTOSHOP_URL",
      fallbackHost: "https://photoshop.wpseemol.site",
      paths: [{ path: "/", label: "Studio" }],
      hooks: [
        "Online Photoshop in the browser",
        "Layers · brushes · export",
        "Signal Blue studio",
        "Edit without installing",
      ],
      bodies: [
        "Browser studio for quick edits.",
        "Layers and brushes — wpseemol branded.",
        "Export and ship visuals fast.",
      ],
      ctas: ["Open studio", "Start editing", "Try brushes"],
    },
    {
      id: "admin",
      name: "Admin Dashboard",
      kind: "package",
      hostKey: "NEXT_PUBLIC_ADMIN_URL",
      fallbackHost: "https://admin.wpseemol.site",
      paths: [{ path: "/", label: "Admin" }],
      hooks: [
        "Admin dashboard for the suite",
        "Users · posts · moderation",
        "Operate your ecosystem",
      ],
      bodies: [
        "Manage users and content from one panel.",
        "Built for the wpseemol API surface.",
      ],
      ctas: ["Open admin", "Manage suite"],
    },
    {
      id: "api",
      name: "backend-api",
      kind: "package",
      hostKey: "NEXT_PUBLIC_API_URL",
      fallbackHost: "https://api.wpseemol.site",
      paths: [
        { path: "/v1/health", label: "Health" },
      ],
      hooks: [
        "API Starter — secure Express + Prisma",
        "Google auth · API public keys",
        "One API for every frontend",
        "Product Launch package",
        "Ecosystem Suite — custom quote",
      ],
      bodies: [
        "From $899 API Starter with key gates.",
        "Shared sessions across locate, arena, social.",
        "Deploy-ready CORS, env, and uploads.",
      ],
      ctas: ["View package", "Contact for API", "Plan a suite"],
    },
  ];
}

/** Visual / copy pattern families — combinatorial with projects. */
export const AD_PATTERNS = [
  "classic",
  "bold",
  "minimal",
  "urgency",
  "social-proof",
  "feature",
  "price",
  "question",
  "howto",
  "launch",
  "gif",
  "portrait",
  "split",
  "chip",
  "night",
  "signal",
  "compact",
  "story",
  "metric",
  "invite",
] as const;

export type AdPattern = (typeof AD_PATTERNS)[number];

export const AD_TONES = [
  "direct",
  "friendly",
  "pro",
  "playful",
  "premium",
] as const;

export type AdTone = (typeof AD_TONES)[number];
