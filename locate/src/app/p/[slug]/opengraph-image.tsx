import { renderShareOgImage, shareOgAlt, shareOgSize } from "@/lib/share-og-image";
import { loadSharedPlace } from "@/lib/shared-place";

export const alt = shareOgAlt;
export const size = shareOgSize;
export const contentType = "image/png";

/** Inline the cover so a slow / failed fetch falls back to the plain card. */
async function photoDataUrl(url: string | undefined): Promise<string | undefined> {
    if (!url) return undefined;
    try {
        const res = await fetch(url, { signal: AbortSignal.timeout(4000) });
        const type = res.headers.get("content-type") || "";
        if (!res.ok || !/^image\/(jpeg|png)/.test(type)) return undefined;
        const buf = Buffer.from(await res.arrayBuffer());
        return `data:${type.split(";")[0]};base64,${buf.toString("base64")}`;
    } catch {
        return undefined;
    }
}

export default async function OpengraphImage({
    params,
}: {
    params: Promise<{ slug: string }>;
}) {
    const place = await loadSharedPlace((await params).slug);
    return renderShareOgImage({
        title: place?.name,
        photoSrc: await photoDataUrl(place?.photos[0]?.url),
    });
}
