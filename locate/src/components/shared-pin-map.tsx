"use client";

import dynamic from "next/dynamic";

const LocationMap = dynamic(
  () => import("./location-map").then((m) => m.LocationMap),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[46vh] min-h-64 items-center justify-center bg-surface text-[15px] text-muted sm:h-96">
        Loading map…
      </div>
    ),
  },
);

type Props = {
  lat: number;
  lng: number;
  title: string;
  photos?: { id: string; url: string }[];
};

/** Read-only map for a generated / shared pin, with the cover photo on the marker. */
export function SharedPinMap({ lat, lng, title, photos = [] }: Props) {
  const cover = photos[0]?.url ?? null;
  return (
    <LocationMap
      coords={{ lat, lng }}
      readOnly
      pinPhoto={cover}
      photos={photos}
      photoTitle={title}
    />
  );
}
