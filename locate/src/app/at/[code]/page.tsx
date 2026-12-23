import type { Metadata } from "next";
import Link from "next/link";
import { SharedPinView } from "@/components/shared-pin-view";
import { pinAddress } from "@/lib/pin-address";
import { decodePin } from "@/lib/pin-code";

// Link previews (WhatsApp, Messenger) need the whole page in one response.
export const instant = false;

type Params = Promise<{ code: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const pin = decodePin((await params).code);
  if (!pin) return { title: "Shared location", robots: { index: false } };
  const address = await pinAddress(pin.lat, pin.lng);
  const title = "Shared location";
  const description = [
    address || `${pin.lat.toFixed(5)}, ${pin.lng.toFixed(5)}`,
    "Open the pin and get directions — Locate by wpseemol.",
  ].join(" ");
  return {
    title,
    description,
    robots: { index: false, follow: true },
    openGraph: { title, description, type: "website" },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default async function ShortPinPage({ params }: { params: Params }) {
  const pin = decodePin((await params).code);
  if (!pin) {
    return (
      <main className="shell flex flex-1 flex-col items-center justify-center gap-3 px-3 py-24 text-center">
        <h1 className="font-display text-2xl text-body">This location link is broken</h1>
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
      title="Shared location"
      address={await pinAddress(pin.lat, pin.lng)}
    />
  );
}
