import { NextResponse } from "next/server";
import { haversineM, type NominatimResponse } from "@/lib/geocode";
import type { NearbyHint } from "@/lib/types";

const UA = "wpseemol-locate/1.0 (https://wpseemol.site; locate tool)";

async function nominatimReverse(
  lat: number,
  lng: number,
  lang: string,
): Promise<NominatimResponse> {
  const url = new URL("https://nominatim.openstreetmap.org/reverse");
  url.searchParams.set("format", "jsonv2");
  url.searchParams.set("lat", String(lat));
  url.searchParams.set("lon", String(lng));
  url.searchParams.set("addressdetails", "1");
  url.searchParams.set("namedetails", "1");
  url.searchParams.set("zoom", "18");

  const res = await fetch(url.toString(), {
    headers: {
      Accept: "application/json",
      "Accept-Language": lang,
      "User-Agent": UA,
    },
    next: { revalidate: 120 },
  });

  if (!res.ok) {
    throw new Error(`Nominatim ${lang} failed`);
  }
  return (await res.json()) as NominatimResponse;
}

type OverpassElement = {
  type: string;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
};

function elementCoords(el: OverpassElement): { lat: number; lng: number } | null {
  if (typeof el.lat === "number" && typeof el.lon === "number") {
    return { lat: el.lat, lng: el.lon };
  }
  if (el.center) {
    return { lat: el.center.lat, lng: el.center.lon };
  }
  return null;
}

async function fetchNearby(lat: number, lng: number): Promise<NearbyHint[]> {
  const query = `
[out:json][timeout:12];
(
  node(around:1500,${lat},${lng})[place];
  way(around:1000,${lat},${lng})[highway][name];
);
out center tags 50;
`.trim();

  try {
    const res = await fetch("https://overpass-api.de/api/interpreter", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8",
        "User-Agent": UA,
      },
      body: `data=${encodeURIComponent(query)}`,
      next: { revalidate: 300 },
    });

    if (!res.ok) return [];

    const data = (await res.json()) as { elements?: OverpassElement[] };
    const hints: NearbyHint[] = [];
    const seen = new Set<string>();

    for (const el of data.elements ?? []) {
      const tags = el.tags ?? {};
      const name = tags.name || tags["name:en"] || tags["name:bn"];
      if (!name) continue;

      const coords = elementCoords(el);
      if (!coords) continue;

      const kind: NearbyHint["kind"] = tags.place ? "place" : "road";
      const nameEn = tags["name:en"] || (kind === "road" ? name : undefined);
      const key = `${kind}:${name.toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);

      hints.push({
        name,
        nameEn: nameEn && nameEn !== name ? nameEn : tags["name:en"],
        kind,
        distanceM: Math.round(haversineM({ lat, lng }, coords)),
      });
    }

    hints.sort((a, b) => {
      if (a.kind !== b.kind) return a.kind === "place" ? -1 : 1;
      return a.distanceM - b.distanceM;
    });

    return hints.slice(0, 12);
  } catch {
    return [];
  }
}

async function fetchPlusCode(lat: number, lng: number): Promise<string> {
  try {
    const url = new URL(
      "https://api.bigdatacloud.net/data/reverse-geocode-client",
    );
    url.searchParams.set("latitude", String(lat));
    url.searchParams.set("longitude", String(lng));
    url.searchParams.set("localityLanguage", "en");

    const res = await fetch(url.toString(), {
      headers: { Accept: "application/json" },
      next: { revalidate: 300 },
    });
    if (!res.ok) return "";
    const data = (await res.json()) as { plusCode?: string };
    return data.plusCode ?? "";
  } catch {
    return "";
  }
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const lat = searchParams.get("lat");
  const lng = searchParams.get("lng");

  if (!lat || !lng) {
    return NextResponse.json(
      { error: "lat and lng are required." },
      { status: 400 },
    );
  }

  const latNum = Number(lat);
  const lngNum = Number(lng);
  if (!Number.isFinite(latNum) || !Number.isFinite(lngNum)) {
    return NextResponse.json(
      { error: "lat and lng must be valid numbers." },
      { status: 400 },
    );
  }
  if (latNum < -90 || latNum > 90 || lngNum < -180 || lngNum > 180) {
    return NextResponse.json(
      { error: "lat/lng out of range." },
      { status: 400 },
    );
  }

  try {
    // Nominatim: sequential to respect ~1 req/s; nearby/plus in parallel
    const [nearby, plusCode] = await Promise.all([
      fetchNearby(latNum, lngNum),
      fetchPlusCode(latNum, lngNum),
    ]);

    let en: Awaited<ReturnType<typeof nominatimReverse>> = {};
    let bn: Awaited<ReturnType<typeof nominatimReverse>> = {};
    try {
      en = await nominatimReverse(latNum, lngNum, "en");
    } catch {
      en = { error: "en failed" };
    }
    try {
      bn = await nominatimReverse(latNum, lngNum, "bn");
    } catch {
      bn = { error: "bn failed" };
    }

    if (en.error && bn.error) {
      return NextResponse.json(
        { error: "Could not reverse-geocode this point." },
        { status: 502 },
      );
    }

    return NextResponse.json({
      en,
      bn,
      nearby,
      plusCode,
    });
  } catch {
    return NextResponse.json(
      { error: "Network error talking to geocoder." },
      { status: 502 },
    );
  }
}
