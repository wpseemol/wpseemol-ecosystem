import { cache } from "react";
import { apiBase } from "./auth";
import type { PlacePhoto, SharedPlace } from "./places";

function locateApiHeaders(): Record<string, string> {
    const headers: Record<string, string> = {
        Accept: "application/json",
        "X-App-Level": "locate",
    };
    const key = process.env.NEXT_PUBLIC_API_PUBLIC_KEY?.trim();
    if (key) headers["X-Api-Public-Key"] = key;
    return headers;
}

/** Server-side fetch of a public /p/<slug> place (page, metadata, OG image). */
export const loadSharedPlace = cache(async (slug: string): Promise<SharedPlace | null> => {
    const base = apiBase();
    if (!base || !/^[A-Za-z0-9_-]{8,24}$/.test(slug)) return null;
    try {
        const res = await fetch(`${base}/v1/locate/places/shared/${slug}`, {
            headers: locateApiHeaders(),
            cache: "no-store",
        });
        if (!res.ok) return null;
        const data = (await res.json()) as { place?: SharedPlace };
        return data.place ?? null;
    } catch {
        return null;
    }
});

/** Server-side fetch of a public photo (owner set photosPublic). No place link required. */
export const loadPublicPhoto = cache(async (photoId: string): Promise<PlacePhoto | null> => {
    const base = apiBase();
    if (!base || !/^[A-Za-z0-9_-]{1,40}$/.test(photoId)) return null;
    try {
        const res = await fetch(`${base}/v1/locate/places/photo/${photoId}`, {
            headers: locateApiHeaders(),
            cache: "no-store",
        });
        if (!res.ok) return null;
        const data = (await res.json()) as { photo?: PlacePhoto };
        return data.photo ?? null;
    } catch {
        return null;
    }
});
