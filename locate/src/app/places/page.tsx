import type { Metadata } from "next";
import { PlacesApp } from "@/components/places-app";

export const metadata: Metadata = {
    title: "Saved places",
    description:
        "Your saved Locate places — home, school, work — with your own landmark, ready to share on WhatsApp, Messenger or Telegram.",
    robots: { index: false, follow: false },
    alternates: { canonical: "/places" },
};

export default function PlacesPage() {
    return <PlacesApp />;
}
