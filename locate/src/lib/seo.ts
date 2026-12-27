import { BRAND_KEYWORDS } from "@/lib/brand-seo";

export const LOCATE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://locate.wpseemol.site"
).replace(/\/+$/, "");

export { PERSON_ID, PORTFOLIO_URL } from "@/lib/brand-seo";

export const SITE_NAME = "Locate by WPSeemol";
export const DEFAULT_TITLE =
  "Find My Location — Current GPS Location, Latitude & Longitude Finder";
export const DEFAULT_DESCRIPTION =
  "Free online location finder: see your current location on the map, get your GPS coordinates (latitude and longitude) and copy your address. No install. Developed by WPSeemol.";

/** Product keywords from root KEYWORDS.md (Locate subdomain), then everyday phrasings. */
export const KEYWORDS = [
  "Locate",
  "My Location",
  "Find My Location",
  "Current Location",
  "Location Finder",
  "GPS Location",
  "Online Location Finder",
  "Find My Current Location",
  "My Current GPS Location",
  "Latitude and Longitude Finder",
  "Get Current Coordinates",
  "GPS Coordinates Finder",
  "Find Latitude and Longitude",
  "IP Location Finder",
  "My Location on Map",
  "Current Location Online",
  "GPS Location Finder Online",
  "Location Finder Bangladesh",
  "where am i",
  "what is my address",
  "lat long finder",
  "coordinates to address",
  "delivery address finder",
  "find my postcode",
  "current location postcode",
  "my postcode",
  "ZIP code finder",
  "postal code finder",
  "locate.wpseemol.site",
  ...BRAND_KEYWORDS,
];

export const FAQ = [
  {
    q: "Who made Locate?",
    a: "Locate was developed by WPSeemol — Seemol Chakroborti (সীমল চক্রবর্তী), a full-stack web developer from Khulna, Bangladesh. His official website is www.wpseemol.site.",
  },
  {
    q: "How do I find my current location?",
    a: "Open Get location, tap “Use my location” and allow location access. Locate shows your spot on the map with GPS latitude and longitude, then fills in your road, area, city, postcode and country.",
  },
  {
    q: "How do I find my current postcode?",
    a: "Open Locate, tap “Find my postcode” or “Use my location”, and allow location access. Your current postcode is highlighted at the top of the checkout fields with a copy button — useful when a form only asks for PIN, ZIP or postcode.",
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
