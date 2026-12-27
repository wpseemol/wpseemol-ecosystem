import type { Metadata } from "next";
import Link from "next/link";
import { SharedPinView } from "@/components/shared-pin-view";
import { loadSharedPlace as loadPlace } from "@/lib/shared-place";

// Link previews (WhatsApp, Messenger) need the whole page in one response.
export const instant = false;

type Params = Promise<{ slug: string }>;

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
            <main className="shell flex flex-1 flex-col items-center justify-center gap-3 py-24 text-center">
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
            postcode={place.postcode}
            accuracyM={place.accuracyM}
            sharedBy={place.sharedBy}
            photos={place.photos}
        />
    );
}
