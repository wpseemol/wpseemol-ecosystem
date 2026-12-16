import type { AddressParts, Coords, NearbyHint } from "./types";

export type NominatimAddress = {
  house_number?: string;
  road?: string;
  pedestrian?: string;
  neighbourhood?: string;
  suburb?: string;
  village?: string;
  hamlet?: string;
  quarter?: string;
  residential?: string;
  town?: string;
  city?: string;
  municipality?: string;
  city_district?: string;
  county?: string;
  state_district?: string;
  state?: string;
  postcode?: string;
  country?: string;
  country_code?: string;
};

export type NominatimResponse = {
  display_name?: string;
  address?: NominatimAddress;
  name?: string;
  error?: string;
};

export type ReverseApiResponse = {
  en: NominatimResponse;
  bn: NominatimResponse;
  nearby: NearbyHint[];
  plusCode?: string;
};

function uniq(values: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const v of values) {
    const key = v.trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(v.trim());
  }
  return out;
}

function pickFirst(...vals: Array<string | undefined>): string {
  for (const v of vals) {
    if (v && v.trim()) return v.trim();
  }
  return "";
}

function isBd(code?: string): boolean {
  return (code ?? "").toLowerCase() === "bd";
}

/** Prefer local area tags; avoid stuffing upazila into area. */
function pickArea(a: NominatimAddress): string {
  return pickFirst(
    a.neighbourhood,
    a.quarter,
    a.hamlet,
    a.residential,
    a.suburb,
    a.village,
  );
}

function pickCity(a: NominatimAddress, countryCode?: string): string {
  if (isBd(countryCode)) {
    // In BD OSM, "county" is usually upazila — keep city for true city/municipality only
    return pickFirst(a.city, a.town, a.municipality);
  }
  return pickFirst(a.city, a.town, a.village, a.municipality, a.county);
}

function pickUpazila(a: NominatimAddress, countryCode?: string): string {
  if (!isBd(countryCode)) return "";
  return pickFirst(a.county);
}

function pickDistrict(a: NominatimAddress, countryCode?: string): string {
  if (isBd(countryCode)) {
    return pickFirst(a.state_district, a.city_district);
  }
  return pickFirst(a.city_district, a.state_district, a.county);
}

export function emptyAddress(): AddressParts {
  return {
    formatted: "",
    formattedBn: "",
    houseNumber: "",
    road: "",
    area: "",
    areaBn: "",
    neighbourhood: "",
    suburb: "",
    city: "",
    upazila: "",
    district: "",
    state: "",
    postcode: "",
    country: "",
    countryCode: "",
    plusCode: "",
    nearby: [],
    note: "",
  };
}

function buildFormatted(parts: {
  houseNumber: string;
  road: string;
  area: string;
  city: string;
  upazila: string;
  district: string;
  state: string;
  postcode: string;
  country: string;
}): string {
  return uniq([
    [parts.houseNumber, parts.road].filter(Boolean).join(" "),
    parts.area,
    parts.city,
    parts.upazila,
    parts.district,
    parts.state,
    parts.postcode,
    parts.country,
  ]).join(", ");
}

export function mapReversePayload(data: ReverseApiResponse): AddressParts {
  const en = data.en.address ?? {};
  const bn = data.bn.address ?? {};
  const code = en.country_code || bn.country_code || "";

  const houseNumber = pickFirst(en.house_number, bn.house_number);
  const road = pickFirst(en.road, en.pedestrian, bn.road, bn.pedestrian);
  const area = pickArea(en) || pickArea(bn);
  const areaBn = pickArea(bn) || pickArea(en);
  const city = pickCity(en, code) || pickCity(bn, code);
  const upazila = pickUpazila(en, code) || pickUpazila(bn, code);
  const district = pickDistrict(en, code) || pickDistrict(bn, code);
  const state = pickFirst(en.state, bn.state);
  const postcode = pickFirst(en.postcode, bn.postcode);
  const country = pickFirst(en.country, bn.country);

  const nearby = data.nearby ?? [];

  // If a closer named place exists than the reverse suburb, surface it in the note / prefer for area suggestions
  const closerPlace = nearby.find(
    (n) => n.kind === "place" && n.distanceM < 600 && n.name && n.name !== area && n.name !== areaBn,
  );

  const noteParts = [
    isBd(code)
      ? "Bangladesh map data often uses mouza/suburb names (e.g. Deana). Local names like Arongghata Podarpar may be missing — tap a nearby name or edit Area before copy."
      : "Map data can differ from the local name people use. Edit fields or pick a nearby name if needed.",
  ];
  if (closerPlace) {
    noteParts.push(
      `Nearby place on the map: ${closerPlace.nameEn || closerPlace.name} (~${Math.round(closerPlace.distanceM)}m).`,
    );
  }

  const formattedEn = buildFormatted({
    houseNumber,
    road,
    area,
    city,
    upazila,
    district,
    state,
    postcode,
    country: pickFirst(en.country) || country,
  });

  const formattedBn = buildFormatted({
    houseNumber,
    road,
    area: areaBn,
    city: pickCity(bn, code) || city,
    upazila: pickUpazila(bn, code) || upazila,
    district: pickDistrict(bn, code) || district,
    state: pickFirst(bn.state) || state,
    postcode,
    country: pickFirst(bn.country) || country,
  });

  return {
    formatted: data.en.display_name || formattedEn,
    formattedBn: data.bn.display_name || formattedBn,
    houseNumber,
    road,
    area,
    areaBn,
    neighbourhood: pickFirst(en.neighbourhood, bn.neighbourhood),
    suburb: pickFirst(en.suburb, bn.suburb),
    city,
    upazila,
    district,
    state,
    postcode,
    country,
    countryCode: code.toUpperCase(),
    plusCode: data.plusCode ?? "",
    nearby,
    note: noteParts.join(" "),
  };
}

export async function reverseGeocode(
  coords: Coords,
  signal?: AbortSignal,
): Promise<AddressParts> {
  const res = await fetch(
    `/api/reverse?lat=${encodeURIComponent(String(coords.lat))}&lng=${encodeURIComponent(String(coords.lng))}`,
    { signal },
  );

  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { error?: string } | null;
    throw new Error(body?.error || "Could not resolve address for this location.");
  }

  const data = (await res.json()) as ReverseApiResponse;
  return mapReversePayload(data);
}

export function formatCoord(n: number, digits = 6): string {
  return n.toFixed(digits);
}

export function haversineM(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
