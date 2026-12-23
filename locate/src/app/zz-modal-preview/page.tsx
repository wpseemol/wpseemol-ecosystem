"use client";

import { useEffect, useState } from "react";
import ImageSaveForWebModal from "@/components/ImageSaveForWebModal";
import { PLACE_PHOTO_PRESET } from "@/lib/place-photos";

export default function Preview() {
  const [file, setFile] = useState<File | null>(null);
  useEffect(() => {
    const c = document.createElement("canvas");
    c.width = 1200;
    c.height = 900;
    const g = c.getContext("2d")!;
    const grad = g.createLinearGradient(0, 0, 1200, 900);
    grad.addColorStop(0, "#1b63ff");
    grad.addColorStop(1, "#f59e0b");
    g.fillStyle = grad;
    g.fillRect(0, 0, 1200, 900);
    c.toBlob((b) => b && setFile(new File([b], "gate.jpg", { type: "image/jpeg" })), "image/jpeg", 0.9);
  }, []);
  if (!file) return null;
  return (
    <ImageSaveForWebModal
      file={file}
      preset={PLACE_PHOTO_PRESET}
      subtitle="Photo 1 of 2"
      onCancel={() => {}}
      onConfirm={async (f, _m, { onProgress }) => {
        for (let i = 0; i <= 20; i++) {
          await new Promise((r) => setTimeout(r, 250));
          onProgress({ loaded: Math.round((f.size * i) / 20), total: f.size });
        }
        await new Promise((r) => setTimeout(r, 1500));
      }}
    />
  );
}
