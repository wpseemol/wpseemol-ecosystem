"use client";

import { useEffect, useState } from "react";
import ImageSaveForWebModal from "@/components/ImageSaveForWebModal";
import { PLACE_PHOTO_PRESET } from "@/lib/place-photos";

export default function CropTest() {
  const [file, setFile] = useState<File | null>(null);
  const [out, setOut] = useState<{ url: string; w: number; h: number } | null>(null);

  useEffect(() => {
    const c = document.createElement("canvas");
    c.width = 1600;
    c.height = 1000;
    const g = c.getContext("2d")!;
    const grd = g.createLinearGradient(0, 0, 1600, 1000);
    grd.addColorStop(0, "#1b63ff");
    grd.addColorStop(1, "#ff7a1b");
    g.fillStyle = grd;
    g.fillRect(0, 0, 1600, 1000);
    g.fillStyle = "#fff";
    g.font = "bold 90px sans-serif";
    for (let x = 0; x < 4; x++)
      for (let y = 0; y < 3; y++) g.fillText(`${"ABCD"[x]}${y + 1}`, 120 + x * 380, 220 + y * 320);
    c.toBlob((b) => b && setFile(new File([b], "test.jpg", { type: "image/jpeg" })), "image/jpeg", 0.9);
  }, []);

  return (
    <div className="p-4 text-body">
      <p id="result">{out ? `${out.w}x${out.h}` : "none"}</p>
      {out ? <img src={out.url} alt="" className="mt-2 w-64" /> : null}
      {file && !out ? (
        <ImageSaveForWebModal
          file={file}
          preset={PLACE_PHOTO_PRESET}
          onCancel={() => setFile(null)}
          onConfirm={async (f, meta) => {
            setOut({ url: URL.createObjectURL(f), w: meta.width, h: meta.height });
          }}
        />
      ) : null}
    </div>
  );
}
