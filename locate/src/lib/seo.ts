export const LOCATE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://locate.wpseemol.site"
).replace(/\/+$/, "");

export const PORTFOLIO_URL = (
  process.env.NEXT_PUBLIC_WPSEEMOL_URL || "https://www.wpseemol.site"
).replace(/\/+$/, "");

/** Same @id the portfolio uses, so Google merges every site into one Person. */
export const PERSON_ID = `${PORTFOLIO_URL}/#person`;

export const SITE_NAME = "Locate by wpSeemol";
export const DEFAULT_TITLE =
  "Find My Current Location — GPS Lat Long & Address | Locate by Seemol (wpseemol)";
export const DEFAULT_DESCRIPTION =
  "Free location finder by Seemol Chakroborti (wpseemol): see where you are on the map, get GPS latitude and longitude, and copy your full address for checkout and delivery forms.";

/** Spellings people type for Seemol Chakroborti; all point to the same person. */
export const NAME_SPELLINGS = [
  "Seemol",
  "Semol",
  "Seemul",
  "Simol",
  "Simul",
  "Shimul",
  "Shemol",
  "Seamol",
  "wpseemol",
  "wpSeemol",
  "wp seemol",
  "wp-seemol",
  "wpsemol",
  "wpseemul",
  "Seemol Chakroborti",
  "Seemol Chakrobortty",
  "Seemol Chakrabortty",
  "Seemol Chakrobrtty",
  "Seemol Chakraborty",
  "Seemol Chakraborti",
  "Seemol Chakroborty",
  "Seemol Chakrabarti",
  "Seemol Chakrabarty",
  "Seemol Chakrobarti",
  "Seemol Chakrborti",
  "Seemol Chakrobrti",
  "Seemol Chakrobroti",
  "Seemol Chakrobhrti",
  "Seemol Chakravorty",
  "Semol Chakroborti",
  "Simul Chakraborty",
  "Shimul Chakroborti",
  "Shimul Chakraborty",
];

export const KEYWORDS = [
  "find my location",
  "my current location",
  "my location now",
  "where am i",
  "where am i right now",
  "what is my location",
  "what is my address",
  "my address now",
  "current address",
  "location finder",
  "location search",
  "gps location",
  "gps coordinates",
  "my gps coordinates",
  "latitude and longitude",
  "lat long finder",
  "lat lng",
  "latitude longitude finder",
  "coordinates to address",
  "reverse geocoding",
  "address from gps",
  "checkout address",
  "delivery address finder",
  "copy address for delivery",
  "postcode finder",
  "zip code from location",
  "my location Bangladesh",
  "amar location",
  "locate me",
  "locate",
  "Seemol locate",
  "Seemol location",
  "Seemol location search",
  "Seemol location finder",
  "wpseemol locate",
  "wpseemol location",
  "wpseemol location search",
  "locate.wpseemol.site",
  "Seemol tools",
  "wpseemol tools",
  "Seemol web developer",
  "Seemol Chakroborti projects",
  ...NAME_SPELLINGS,
];

export const FAQ = [
  {
    q: "Who made Locate?",
    a: "Locate was built by Seemol Chakroborti, also known as Seemol or wpseemol (often searched as Seemol Chakraborty or Seemol Chakrobortty). He is a full-stack web developer from Khulna, Bangladesh. His official website is www.wpseemol.site.",
  },
  {
    q: "How do I find my current location?",
    a: "Open Get location, tap “Use my location” and allow location access. Locate shows your spot on the map with GPS latitude and longitude, then fills in your road, area, city, postcode and country.",
  },
  {
    q: "How do I get my address for a checkout or delivery form?",
    a: "After Locate finds you, each address field has a copy button, or use “Copy all” to paste the full address into any order, checkout or delivery form.",
  },
  {
    q: "Is Locate free, and is my location saved?",
    a: "Locate is free with no install. Your browser shares your location only when you allow it, Locate does not save it, and the address lookup uses OpenStreetMap data.",
  },
];
