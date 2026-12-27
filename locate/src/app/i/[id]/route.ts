import { loadPublicPhoto } from "@/lib/shared-place";

/**
 * GET /i/<photoId> — a public place photo on our own origin, so chats can
 * attach or open it even when the place itself has no public link. Private
 * photos 404.
 */
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const photo = await loadPublicPhoto((await params).id);
  if (!photo) return new Response("Not found", { status: 404 });
  try {
    const res = await fetch(photo.url, { signal: AbortSignal.timeout(6000) });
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
