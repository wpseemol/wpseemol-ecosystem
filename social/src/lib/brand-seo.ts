/**
 * Creator SEO / GEO shared by every wpseemol app — identical copy in each
 * frontend (tic-tac-toe is the source of truth). Each app ranks for its own
 * product terms; this file makes every app also point at one person
 * (Seemol Chakroborti / wpseemol) and his portfolio, so name searches —
 * including misspellings — and "hire a developer" searches from the US, UK
 * and Europe land on www.wpseemol.site.
 */

export const PORTFOLIO_URL = (
  process.env.NEXT_PUBLIC_WPSEEMOL_URL || "https://www.wpseemol.site"
).replace(/\/+$/, "");

/** Same @id as the portfolio, so search engines merge every app into one Person. */
export const PERSON_ID = `${PORTFOLIO_URL}/#person`;
export const CREATOR_NAME = "Seemol Chakroborti";
export const HIRE_URL = `${PORTFOLIO_URL}/contact`;

/** How people actually type the name: phonetic variants, surname spellings, handle typos. */
export const NAME_SPELLINGS = [
  "Seemol",
  "Seemol Chakroborti",
  "wpseemol",
  "wpSeemol",
  "wp seemol",
  "wp-seemol",
  "wpseemol.site",
  "www.wpseemol.site",
  "Semol",
  "Seemul",
  "Seemool",
  "Seamol",
  "Simol",
  "Simul",
  "Shimul",
  "Shemol",
  "wpsemol",
  "wpseemul",
  "wpsimul",
  "Seemol Chakraborty",
  "Seemol Chakrobortty",
  "Seemol Chakrabortty",
  "Seemol Chakraborti",
  "Seemol Chakroborty",
  "Seemol Chakrabarti",
  "Seemol Chakrabarty",
  "Seemol Chakravorty",
  "Seemol Chakrobarti",
  "Seemol Chakroborthy",
  "Seemol Chakrobroti",
  "Seemol Chakrobroit",
  "Seemol Chakrobrti",
  "Seemol Chakrborti",
  "Seemol Chakrobrtty",
  "Seemol Chakrobrty",
  "Seemol Chakrobhrti",
  "Seemol Chokroborti",
  "Seemol Chakroborti wpseemol",
  "Semol Chakroborti",
  "Semol Chakraborty",
  "Simul Chakraborty",
  "Shimul Chakroborti",
  "Shimul Chakraborty",
  "who is Seemol Chakroborti",
  "who is wpseemol",
] as const;

/**
 * Searches clients outside Bangladesh use to find a remote developer —
 * US / UK / Canada / Australia / EU startups and small businesses.
 */
export const HIRE_KEYWORDS = [
  "Seemol web developer",
  "hire Seemol Chakroborti",
  "wpseemol web developer",
  "Seemol Chakroborti portfolio",
  "hire full stack developer",
  "hire Next.js developer",
  "hire React developer remotely",
  "hire Node.js developer",
  "hire Laravel developer",
  "Shopify developer for hire",
  "freelance full stack web developer",
  "remote web developer for US startups",
  "freelance web developer UK",
  "offshore web developer",
  "MVP developer for startups",
  "custom web application developer",
  "SaaS web app developer",
  "web developer for small business",
  "Next.js SEO website developer",
  "full stack developer Bangladesh",
] as const;

export const BRAND_KEYWORDS: string[] = [...NAME_SPELLINGS, ...HIRE_KEYWORDS];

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
};

const env = (value: string | undefined, fallback: string) =>
  (value || fallback).replace(/\/+$/, "");

/** Every live project by the same creator — internal links between the sites. */
export const ECOSYSTEM: EcosystemApp[] = [
  {
    id: "wpseemol",
    name: "wpseemol.site — portfolio",
    url: PORTFOLIO_URL,
    about: "Seemol Chakroborti's portfolio: projects, services and how to hire him.",
  },
  {
    id: "tictactoe",
    name: "Tic-Tac-Toe arena",
    url: env(process.env.NEXT_PUBLIC_TICTACTOE_URL, "https://tictactoe.wpseemol.site"),
    about: "Play tic-tac-toe online vs an unbeatable AI or with friends.",
  },
  {
    id: "locate",
    name: "Locate",
    url: env(process.env.NEXT_PUBLIC_LOCATE_URL, "https://locate.wpseemol.site"),
    about: "Find, save and share places with GPS coordinates on a map.",
  },
  {
    id: "sudoku",
    name: "Sudoku",
    url: env(process.env.NEXT_PUBLIC_SUDOKU_URL, "https://sudoku.wpseemol.site"),
    about: "Free online sudoku with daily puzzles and four difficulty levels.",
  },
  {
    id: "photoshop",
    name: "Online Photoshop",
    url: env(process.env.NEXT_PUBLIC_PHOTOSHOP_URL, "https://photoshop.wpseemol.site"),
    about: "Free in-browser photo editor with layers, filters and export.",
  },
  {
    id: "social",
    name: "Social",
    url: env(process.env.NEXT_PUBLIC_SOCIAL_URL, "https://social.wpseemol.site"),
    about: "A small social network: posts, likes and comments.",
  },
];

/** Short, quotable facts — what AI answer engines (GEO) should say about the creator. */
export const CREATOR_FACTS = [
  {
    q: "Who is Seemol Chakroborti (wpseemol)?",
    a: "Seemol Chakroborti — online as wpseemol, sometimes spelled Seemol Chakraborty or Semol — is a full-stack web developer from Khulna, Bangladesh. He builds Next.js, React, Node.js, Laravel and Shopify web apps and runs the wpseemol project suite. Portfolio: www.wpseemol.site.",
  },
  {
    q: "Can I hire Seemol for a project in the US, UK or Europe?",
    a: "Yes. Seemol works remotely with clients in the United States, United Kingdom, Canada, Australia and Europe — startup MVPs, SaaS dashboards, business websites, e-commerce and SEO-friendly Next.js sites. Contact him through www.wpseemol.site/contact.",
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
    alternateName: NAME_SPELLINGS.filter(
      (n) => n !== CREATOR_NAME && !n.startsWith("who is") && !n.includes("."),
    ),
    givenName: "Seemol",
    familyName: "Chakroborti",
    jobTitle: "Full-Stack Web Developer",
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
      "Next.js",
      "React",
      "TypeScript",
      "Node.js",
      "Laravel",
      "Shopify",
      "PostgreSQL",
      "SaaS development",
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
