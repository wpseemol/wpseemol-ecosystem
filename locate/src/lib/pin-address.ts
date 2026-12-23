import { cache } from "react";

const UA = "wpseemol-locate/1.0 (https://wpseemol.site; locate tool)";

/** Server-side street address for a short pin link; null when the lookup is slow or fails. */
export const pinAddress = cache(
  async (lat: number, lng: number): Promise<string | null> => {
    const url = new URL("https://nominatim.openstreetmap.org/reverse");
    url.searchParams.set("format", "jsonv2");
    url.searchParams.set("lat", lat.toFixed(6));
    url.searchParams.set("lon", lng.toFixed(6));
    url.searchParams.set("zoom", "18");
    try {
      const res = await fetch(url, {
        headers: {
          Accept: "application/json",
          "Accept-Language": "en",
          "User-Agent": UA,
        },
        signal: AbortSignal.timeout(3000),
        next: { revalidate: 86_400 },
      });
      if (!res.ok) return null;
      const data = (await res.json()) as { display_name?: string };
      return data.display_name?.trim().slice(0, 200) || null;
    } catch {
      return null;
    }
  },
);
