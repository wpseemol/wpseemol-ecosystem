/** Ad inventory: live wpseemol ecosystem products + partner sites. */

export type AdProjectId =
  | "wpseemol"
  | "tictactoe"
  | "locate"
  | "sudoku"
  | "social"
  | "photoshop"
  | "api"
  | "khulnawash"
  | "devjoo"
  | "sellylo";

export type AdProject = {
  id: AdProjectId;
  name: string;
  kind: "tool" | "portfolio" | "package" | "hire" | "partner";
  /** Ecosystem apps can be re-pointed per env; partner sites are fixed. */
  hostKey?: string;
  fallbackHost: string;
  /** Tag outbound clicks so partners can see traffic from the ecosystem. */
  utm?: boolean;
  paths: { path: string; label: string }[];
  hooks: string[];
  bodies: string[];
  ctas: string[];
  /** Only this product's own creatives — never borrowed from another product. */
  media?: string[];
};

function stripSlash(url: string) {
  return url.replace(/\/+$/, "");
}

function envUrl(key: string | undefined, fallback: string) {
  const v = key ? process.env[key]?.trim() : undefined;
  return stripSlash(v || fallback);
}

export function projectBaseUrl(p: AdProject): string {
  return envUrl(p.hostKey, p.fallbackHost);
}

/** All advertisers — ads rotate across these (minus the app showing them). */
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
        "Need an MVP in weeks?",
        "Laravel · MERN · Next.js dev",
      ],
      bodies: [
        "Games, maps, social, studio — one ecosystem.",
        "Case-style projects and live tools.",
        "Hire for MVP, API, or multi-app suites.",
        "Signal Blue brand · product-minded builds.",
        "From idea to deployed product, end to end.",
      ],
      ctas: ["Visit site", "Browse tools", "See projects", "About Seemol", "Hire me"],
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
        "Can you beat Hard mode?",
      ],
      bodies: [
        "Google login · match notes · recent games.",
        "Perfect Hard mode or casual Easy slips.",
        "Live thinking indicator + win moments.",
        "Build a roster, then challenge online.",
        "Quick 30-second games, endless rematches.",
      ],
      ctas: ["Play now", "vs AI", "Go online", "Find friends", "Open arena"],
      media: ["/ads/arena-board.svg"],
    },
    {
      id: "locate",
      name: "Locate",
      kind: "tool",
      hostKey: "NEXT_PUBLIC_LOCATE_URL",
      fallbackHost: "https://locate.wpseemol.site",
      paths: [{ path: "/", label: "Map" }],
      hooks: [
        "Drop a live map pin",
        "Share delivery coords fast",
        "Copy address fields in one tap",
        "Hand off a location link",
        "Pin · share · done",
        "Lost the rider again?",
      ],
      bodies: [
        "Live map pin for drivers and meetups.",
        "Share precise coords without the chat mess.",
        "Built for logistics-style handoffs.",
        "Lat, long and checkout address in seconds.",
      ],
      ctas: ["Open Locate", "Drop a pin", "Share map", "Find me"],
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
        "One grid. Zero guesses.",
      ],
      bodies: [
        "Competitive grids with climb difficulty.",
        "Track wins and keep your streak.",
        "Clean board · sharp focus.",
        "A fresh puzzle every visit.",
      ],
      ctas: ["Play Sudoku", "Climb Hard", "See winners", "Start a grid"],
      media: ["/ads/sudoku-pulse.svg"],
    },
    {
      id: "social",
      name: "Social",
      kind: "tool",
      hostKey: "NEXT_PUBLIC_SOCIAL_URL",
      fallbackHost: "https://social.wpseemol.site",
      paths: [{ path: "/", label: "Feed" }],
      hooks: [
        "Social — posts, likes, comments",
        "Lean feed · same Google login",
        "Share a moment with the suite",
        "Friends graph across apps",
        "A feed without the noise",
      ],
      bodies: [
        "Lightweight social on the wpseemol account.",
        "Posts, likes, comments — no clutter.",
        "Connect once, use everywhere.",
        "Say hi to the people you play with.",
      ],
      ctas: ["Open Social", "View feed", "Connect", "Post now"],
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
        "Quick edits, zero downloads",
      ],
      bodies: [
        "Browser studio for quick edits.",
        "Layers and brushes — wpseemol branded.",
        "Export and ship visuals fast.",
        "Crop, paint and export in one tab.",
      ],
      ctas: ["Open studio", "Start editing", "Try brushes"],
    },
    {
      id: "api",
      name: "API Starter",
      kind: "package",
      hostKey: "NEXT_PUBLIC_API_URL",
      fallbackHost: "https://api.wpseemol.site",
      paths: [{ path: "/v1", label: "Package" }],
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
    {
      id: "khulnawash",
      name: "KhulnaWash",
      kind: "partner",
      fallbackHost: "https://khulnawash.com",
      utm: true,
      paths: [
        { path: "/", label: "Order" },
        { path: "/track", label: "Track" },
      ],
      hooks: [
        "ময়লা কাপড়ের দুশ্চিন্তা ছেড়ে দিন",
        "Laundry pickup in Khulna",
        "প্রতি পিস মাত্র ৳১০ থেকে",
        "শীতের কাপড় ফ্রেশ করে নিন",
        "কম্বল ওয়াশ ৳২৫০ থেকে",
        "72-hour wash & iron delivery",
        "৫% ছাড় — কোড KHULNA5",
        "85+ areas across Khulna",
      ],
      bodies: [
        "বাসা থেকে পিকআপ, ওয়াশ ও আয়রন শেষে হোম ডেলিভারি।",
        "Home pickup, hygienic wash, ironed and packed.",
        "৭২ ঘণ্টার মধ্যে ডেলিভারি · অনলাইনে অর্ডার ট্র্যাক।",
        "Boyra, Sonadanga, Daulatpur and more.",
        "Call or WhatsApp +8801755087025 — we order for you.",
      ],
      ctas: ["Order pickup", "অর্ডার করুন", "Check my area", "Track order"],
      media: ["https://khulnawash.com/og-image.jpg"],
    },
    {
      id: "devjoo",
      name: "Devjoo",
      kind: "partner",
      fallbackHost: "https://www.devjoo.com",
      utm: true,
      paths: [{ path: "/", label: "Studio" }],
      hooks: [
        "Devjoo — custom web engineering",
        "Custom WordPress plugins",
        "WooCommerce that actually scales",
        "Laravel, React & Vue builds",
        "Shopify stores, done right",
        "Technical SEO by engineers",
        "No page-builder bloat",
      ],
      bodies: [
        "Founder-led studio by Md Junayed.",
        "Bespoke production systems, built to last.",
        "Plugins, stores and apps — custom, not templated.",
        "Faster sites, cleaner code, better rankings.",
      ],
      ctas: ["Hire Devjoo", "See services", "Start a project", "Get a quote"],
      media: ["https://devjoo.com/images/og-default.jpg"],
    },
    {
      id: "sellylo",
      name: "Sellylo",
      kind: "partner",
      fallbackHost: "https://sellylo.com",
      utm: true,
      paths: [{ path: "/", label: "Shop" }],
      hooks: [
        "Print products, customized first",
        "Labels from ৳10",
        "Business cards from ৳8",
        "Your photo on a mug",
        "4 × 6″ photo prints — ৳40",
        "Design it in the browser",
      ],
      bodies: [
        "Labels, photos, cards and objects — we handle production.",
        "Real print sizes. Design once, we fulfill.",
        "Customize as a guest, sign in to checkout.",
        "No software install — print-ready in minutes.",
      ],
      ctas: ["Customize now", "Shop prints", "Design a label", "Make a mug"],
      media: ["/ads/sellylo-print.svg"],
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
