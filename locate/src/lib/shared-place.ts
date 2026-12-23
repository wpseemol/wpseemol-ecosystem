import { cache } from "react";
import { apiBase } from "./auth";
import type { SharedPlace } from "./places";

/** Server-side fetch of a public /p/<slug> place (page, metadata, OG image). */
export const loadSharedPlace = cache(async (slug: string): Promise<SharedPlace | null> => {
    const base = apiBase();
    if (!base || !/^[A-Za-z0-9_-]{8,24}$/.test(slug)) return null;
    const headers: Record<string, string> = {
        Accept: "application/json",
        "X-App-Level": "locate",
    };
    const key = process.env.NEXT_PUBLIC_API_PUBLIC_KEY?.trim();
    if (key) headers["X-Api-Public-Key"] = key;
    try {
        const res = await fetch(`${base}/v1/locate/places/shared/${slug}`, {
            headers,
            cache: "no-store",
        });
        if (!res.ok) return null;
        const data = (await res.json()) as { place?: SharedPlace };
        return data.place ?? null;
    } catch {
        return null;
    }
});
