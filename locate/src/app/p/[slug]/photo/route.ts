import { loadSharedPlace } from "@/lib/shared-place";

/**
 * GET /p/<slug>/photo — the shared place's cover photo on our own origin, so
 * messages and emails can link it and phones can attach it to a share. The API
 * returns no photos for private places, so this is 404 for them.
 */
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const place = await loadSharedPlace((await params).slug);
  const cover = place?.photos[0];
  if (!cover) return new Response("Not found", { status: 404 });
  try {
    const res = await fetch(cover.url, { signal: AbortSignal.timeout(6000) });
    const type = res.headers.get("content-type")?.split(";")[0] || "";
    if (!res.ok || !/^image\/(jpeg|png|webp)$/.test(type)) {
      return new Response("Not found", { status: 404 });
    }
    return new Response(res.body, {
      headers: {
        "Content-Type": type,
        "Cache-Control": "public, max-age=600",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new Response("Photo unavailable", { status: 502 });
  }
}
