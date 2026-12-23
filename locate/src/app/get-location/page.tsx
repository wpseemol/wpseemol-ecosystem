import type { Metadata } from "next";
import { LocateApp } from "@/components/locate-app";

export const metadata: Metadata = {
  title: "Get My Location — GPS Lat Long & Address",
  description:
    "Use your GPS to see where you are on the map, get latitude and longitude, and copy your full address for checkout and delivery forms.",
  alternates: {
    canonical: "/get-location",
  },
  openGraph: {
    url: "/get-location",
  },
};

export default function GetLocationPage() {
  return <LocateApp />;
}
