import type { Metadata } from "next";
import Link from "next/link";
import { SharedPinView } from "@/components/shared-pin-view";

// Link previews (WhatsApp, Messenger) need the whole page in one response.
export const instant = false;

type Search = Promise<{ [key: string]: string | string[] | undefined }>;

function one(v: string | string[] | undefined, max: number): string | null {
    const s = (Array.isArray(v) ? v[0] : v)?.trim();
    return s ? s.slice(0, max) : null;
}

function parsePin(sp: Awaited<Search>) {
    const [latRaw, lngRaw] = (one(sp.ll, 40) || "").split(",");
    const lat = Number(latRaw);
    const lng = Number(lngRaw);
    if (
        !Number.isFinite(lat) ||
        !Number.isFinite(lng) ||
        Math.abs(lat) > 90 ||
        Math.abs(lng) > 180
    ) {
        return null;
    }
    return {
        lat,
        lng,
        address: one(sp.a, 200),
        name: one(sp.n, 80),
        landmark: one(sp.l, 200),
    };
}

export async function generateMetadata({
    searchParams,
}: {
    searchParams: Search;
}): Promise<Metadata> {
    const pin = parsePin(await searchParams);
    if (!pin) return { title: "Shared location", robots: { index: false } };

    const title = pin.name ? `${pin.name} — shared location` : "Shared location";
    const description = [
        pin.landmark ? `Landmark: ${pin.landmark}.` : null,
        pin.address || `${pin.lat.toFixed(5)}, ${pin.lng.toFixed(5)}`,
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

export default async function SharedPinPage({
    searchParams,
}: {
    searchParams: Search;
}) {
    const pin = parsePin(await searchParams);

    if (!pin) {
        return (
            <main className="shell flex flex-1 flex-col items-center justify-center gap-3 px-3 py-24 text-center">
                <h1 className="font-display text-2xl text-body">
                    This location link is incomplete
                </h1>
                <p className="text-muted">Ask the sender to share it again.</p>
                <Link href="/get-location" className="text-brand-ink underline">
                    Find your own location
                </Link>
            </main>
        );
    }

    return (
        <SharedPinView
            lat={pin.lat}
            lng={pin.lng}
            title={pin.name || "Shared location"}
            landmark={pin.landmark}
            address={pin.address}
        />
    );
}
