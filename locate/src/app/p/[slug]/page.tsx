import type { Metadata } from "next";
import Link from "next/link";
import { cache } from "react";
import { SharedPinView } from "@/components/shared-pin-view";
import { apiBase } from "@/lib/auth";
import type { SharedPlace } from "@/lib/places";

// Link previews (WhatsApp, Messenger) need the whole page in one response.
export const instant = false;

type Params = Promise<{ slug: string }>;

const loadPlace = cache(async (slug: string): Promise<SharedPlace | null> => {
    const base = apiBase();
    if (!base || !/^[A-Za-z0-9_-]{8,24}$/.test(slug)) return null;
    const headers: Record<string, string> = {
        Accept: "application/json",
        "X-App-Level": "locate",
    };
    const key = process.env.NEXT_PUBLIC_API_PUBLIC_KEY?.trim();
    if (key) headers["X-Api-Public-Key"] = key;
    try {
        const res = await fetch(`${base}/v1/places/shared/${slug}`, {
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

export async function generateMetadata({
    params,
}: {
    params: Params;
}): Promise<Metadata> {
    const place = await loadPlace((await params).slug);
    if (!place) return { title: "Shared place", robots: { index: false } };

    const who = place.sharedBy.name ? ` by ${place.sharedBy.name}` : "";
    const title = `${place.name} — shared${who}`;
    const description = [
        place.landmark ? `Landmark: ${place.landmark}.` : null,
        place.address,
        "Open the pin and get directions — Locate by wpseemol.",
    ]
        .filter(Boolean)
        .join(" ");

    return {
        title,
        description,
        robots: { index: false, follow: true },
        openGraph: { title, description, type: "website" },
        twitter: { card: "summary_large_image", title, description },
    };
}

export default async function SharedPlacePage({ params }: { params: Params }) {
    const place = await loadPlace((await params).slug);

    if (!place) {
        return (
            <main className="shell flex flex-1 flex-col items-center justify-center gap-3 px-3 py-24 text-center">
                <h1 className="font-display text-2xl text-body">
                    This place is no longer shared
                </h1>
                <p className="text-muted">
                    The owner may have turned off the link. Ask them to send it
                    again.
                </p>
                <Link href="/get-location" className="text-brand-ink underline">
                    Find your own location
                </Link>
            </main>
        );
    }

    return (
        <SharedPinView
            lat={place.lat}
            lng={place.lng}
            title={place.name}
            landmark={place.landmark}
            address={place.address}
            accuracyM={place.accuracyM}
            sharedBy={place.sharedBy}
        />
    );
}
