"use client";
import { useState } from "react";
import { PlaceCard, ViewToggle } from "@/components/places-app";
import type { SavedPlace } from "@/lib/places";

const base = { lat: 22.879814, lng: 89.51554, accuracyM: 12, photosPublic: true, sharedWith: [], createdAt: "", updatedAt: "" };
const img = (n: string) => ({ id: n, url: `http://localhost:9000/place-images/${n}`, width: 1024, height: 768, bytes: 1 });
const places = [
  { ...base, id: "a", name: "Home sdfdf", category: "home", landmark: "Blue gate, opposite Sonadanga mosque, 3rd floor", address: "Palpara, Dighalia, Khulna District, Khulna Division, 9202, Bangladesh", shareSlug: "FYqMn3-PMHqp", photos: [img("home-sdfdf-1798050367811-b9c26ab3aebf391f.jpg"), img("home-sdfdf-1798050367837-8e3d1d5023911192.jpg")] },
  { ...base, id: "b", name: "My school", category: "school", landmark: null, address: "Moddhodanga Main Road, Dighalia, Khulna 9202", shareSlug: null, photos: [] },
  { ...base, id: "c", name: "Office", category: "work", landmark: "Near the big banyan tree", address: null, shareSlug: null, photos: [], sharedWith: [{}, {}] },
  { ...base, id: "d", name: "Shop", category: "shop", landmark: null, address: "New Market, Khulna", shareSlug: "abcdEFGH1234", photos: [] },
] as unknown as SavedPlace[];

export default function Preview() {
  const [view, setView] = useState<"grid" | "list">("grid");
  return (
    <main className="shell flex flex-col gap-4 px-3 py-6 sm:px-6 xl:px-10">
      <div className="flex justify-end"><ViewToggle view={view} onChange={setView} /></div>
      <ul className={view === "list" ? "flex flex-col gap-2.5" : "grid gap-3 sm:grid-cols-2 lg:grid-cols-3"}>
        {places.map((p) => <PlaceCard key={p.id} place={p} view={view} onOpen={() => {}} />)}
      </ul>
    </main>
  );
}
