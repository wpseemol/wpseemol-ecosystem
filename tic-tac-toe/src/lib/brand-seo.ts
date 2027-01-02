/**
 * Creator SEO / GEO shared by every wpseemol app — identical copy in each
 * frontend (tic-tac-toe is the source of truth). Keyword source: root
 * `KEYWORDS.md`.
 *
 * Each subdomain ranks for its own product terms; personal-name and developer
 * keywords belong to the root portfolio (www.wpseemol.com). Apps only add the
 * short `BRAND_KEYWORDS` identity set, link back with `creditText`, and share
 * one Person node (spelling variants live in its `alternateName`).
 */

export const PORTFOLIO_URL = (
  process.env.NEXT_PUBLIC_WPSEEMOL_URL || "https://www.wpseemol.com"
).replace(/\/+$/, "");

/** Same @id as the portfolio, so search engines merge every app into one Person. */
export const PERSON_ID = `${PORTFOLIO_URL}/#person`;
export const CREATOR_NAME = "Seemol Chakroborti";
export const CREATOR_NAME_BN = "সীমল চক্রবর্তী";
export const CREATOR_HANDLE = "WPSeemol";
export const HIRE_URL = `${PORTFOLIO_URL}/contact`;

/** Preferred public forms — always first, used consistently everywhere. */
export const PREFERRED_NAMES = [
  CREATOR_NAME,
  CREATOR_HANDLE,
  CREATOR_NAME_BN,
  "Seemol",
  "সীমল",
] as const;

/**
 * Genuine search / typing variants of the same name (not extra official names).
 * Used in Person `alternateName` and the root site's name-spelling FAQ only.
 * Don't add শ্যামল — it's a different name.
 */
export const NAME_SPELLINGS = [
  ...PREFERRED_NAMES,
  "wpseemol",
  "WP Seemol",
  "WP-Seemol",
  "Seemol Chakraborty",
  "Seemol Chakroborty",
  "Seemol Chakrabarti",
  "Seemol Chakrabarty",
  "Seemol Chakrabortee",
  "Seemol Chakrobarti",
  "Seemol Chakraborti",
  "Seemol Chakrobrti",
  "Seemol C. Chakroborti",
  "S. Chakroborti",
  "Semol",
  "Simol",
  "Simul",
  "Seemal",
  "Shimol",
  "Shymol",
  "Seemool",
  "Seemul",
  "Simol Chakroborti",
  "Simol Chakraborty",
  "Simul Chakroborti",
  "Simul Chakraborty",
  "Shimol Chakroborti",
  "Shimol Chakraborty",
  "Seemal Chakroborti",
  "Semol Chakroborti",
  "সীমল চক্রবর্তি",
  "সিমল চক্রবর্তী",
  "শীমল চক্রবর্তী",
  "শিমল চক্রবর্তী",
  "সীমোল চক্রবর্তী",
  "সিমোল চক্রবর্তী",
] as const;

/** The only creator keywords a project subdomain adds after its own product keywords. */
export const BRAND_KEYWORDS: string[] = [CREATOR_NAME, CREATOR_HANDLE, CREATOR_NAME_BN];

/** Where the clients are: used for Person / Service `areaServed`. */
export const AREA_SERVED = [
  { "@type": "Country", name: "United States" },
  { "@type": "Country", name: "United Kingdom" },
  { "@type": "Country", name: "Canada" },
  { "@type": "Country", name: "Australia" },
  { "@type": "Country", name: "Germany" },
  { "@type": "Country", name: "Netherlands" },
  { "@type": "Country", name: "Bangladesh" },
  { "@type": "Place", name: "Worldwide (remote)" },
];

export type EcosystemApp = {
  id: "wpseemol" | "tictactoe" | "locate" | "sudoku" | "social" | "photoshop";
  name: string;
  url: string;
  about: string;
  /** Descriptive anchor text when another site links here. */
  linkText: string;
  /** "Created by …" credit this app shows when linking back to the portfolio. */
  creditText: string;
};

const env = (value: string | undefined, fallback: string) =>
  (value || fallback).replace(/\/+$/, "");

/** Every live project by the same creator — internal links between the sites. */
export const ECOSYSTEM: EcosystemApp[] = [
  {
    id: "wpseemol",
    name: "WPSeemol — portfolio",
    url: PORTFOLIO_URL,
    about: "Seemol Chakroborti's portfolio: projects, skills and how to hire him.",
    linkText: "Seemol Chakroborti (WPSeemol) — Full Stack Web Developer",
    creditText: "Seemol Chakroborti (WPSeemol)",
  },
  {
    id: "tictactoe",
    name: "Tic Tac Toe",
    url: env(process.env.NEXT_PUBLIC_TICTACTOE_URL, "https://tictactoe.wpseemol.com"),
    about: "Play Tic Tac Toe (XO game) online free — vs the computer or with friends.",
    linkText: "Free Online Tic Tac Toe Game",
    creditText: "Created by Seemol Chakroborti",
  },
  {
    id: "locate",
    name: "Locate",
    url: env(process.env.NEXT_PUBLIC_LOCATE_URL, "https://locate.wpseemol.com"),
    about: "Find my current location: GPS latitude and longitude on a map.",
    linkText: "Location Finder Project",
    creditText: "Developed by WPSeemol",
  },
  {
    id: "sudoku",
    name: "WPSudoku",
    url: env(process.env.NEXT_PUBLIC_SUDOKU_URL, "https://sudoku.wpseemol.com"),
    about: "Free online Sudoku puzzles — easy, medium and hard.",
    linkText: "WPSudoku Online Puzzle Game",
    creditText: "A Project by WPSeemol",
  },
  {
    id: "photoshop",
    name: "wpSketch",
    url: env(process.env.NEXT_PUBLIC_PHOTOSHOP_URL, "https://sketch.wpseemol.com"),
    about: "Free in-browser photo editor with layers, filters and export.",
    linkText: "wpSketch Free Online Photo Editor",
    creditText: "A Project by WPSeemol",
  },
  {
    id: "social",
    name: "Social",
    url: env(process.env.NEXT_PUBLIC_SOCIAL_URL, "https://social.wpseemol.com"),
    about: "A small social network: posts, likes and comments.",
    linkText: "WPSeemol Social",
    creditText: "A Project by WPSeemol",
  },
];

export function ecosystemApp(id: EcosystemApp["id"]): EcosystemApp {
  return ECOSYSTEM.find((a) => a.id === id)!;
}

/** Short, quotable facts — what AI answer engines (GEO) should say about the creator. */
export const CREATOR_FACTS = [
  {
    q: "Who is Seemol Chakroborti (WPSeemol)?",
    a: "Seemol Chakroborti (সীমল চক্রবর্তী), known online as WPSeemol, is a full-stack web developer from Khulna, Bangladesh. He builds websites and web applications with React, Next.js, Laravel, WordPress, PHP and JavaScript. Portfolio: www.wpseemol.com.",
  },
  {
    q: "Can I hire Seemol for a project in the US, UK or Europe?",
    a: "Yes. Seemol works remotely with clients in the United States, United Kingdom, Canada, Australia and Europe — startup MVPs, SaaS dashboards, business websites, e-commerce and SEO-friendly Next.js sites. Contact him through www.wpseemol.com/contact.",
  },
];

/** Full JSON-LD for an app's root layout: WebSite + WebApplication + creator Person. */
export function appJsonLd(app: {
  url: string;
  name: string;
  description: string;
  category: string;
  alternateName?: string[];
}) {
  const url = app.url.replace(/\/+$/, "");
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${url}/#website`,
        url,
        name: app.name,
        alternateName: app.alternateName,
        description: app.description,
        inLanguage: "en",
        publisher: { "@id": PERSON_ID },
        creator: { "@id": PERSON_ID },
      },
      {
        "@type": "WebApplication",
        "@id": `${url}/#app`,
        name: app.name,
        url,
        description: app.description,
        applicationCategory: app.category,
        operatingSystem: "Web",
        isAccessibleForFree: true,
        offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
        author: { "@id": PERSON_ID },
        creator: { "@id": PERSON_ID },
      },
      creatorPersonLd(),
    ],
  };
}

/** The Person node — reuse it in every app's JSON-LD @graph. */
export function creatorPersonLd() {
  return {
    "@type": "Person",
    "@id": PERSON_ID,
    name: CREATOR_NAME,
    alternateName: NAME_SPELLINGS.filter((n) => n !== CREATOR_NAME && !n.includes(".")),
    givenName: "Seemol",
    familyName: "Chakroborti",
    jobTitle: "Full Stack Web Developer",
    description: CREATOR_FACTS[0].a,
    url: PORTFOLIO_URL,
    image: `${PORTFOLIO_URL}/opengraph-image`,
    address: {
      "@type": "PostalAddress",
      addressLocality: "Khulna",
      addressCountry: "BD",
    },
    areaServed: AREA_SERVED,
    knowsAbout: [
      "Full-Stack Web Development",
      "React",
      "Next.js",
      "Laravel",
      "WordPress",
      "PHP",
      "JavaScript",
      "TypeScript",
      "Node.js",
      "PostgreSQL",
      "Technical SEO",
    ],
    makesOffer: {
      "@type": "Offer",
      url: HIRE_URL,
      itemOffered: {
        "@type": "Service",
        name: "Remote full-stack web development",
        areaServed: AREA_SERVED,
      },
    },
    sameAs: [
      "https://github.com/wpseemol",
      "https://linkedin.com/in/wpseemolme",
      "https://facebook.com/wpseemol",
    ],
  };
}
