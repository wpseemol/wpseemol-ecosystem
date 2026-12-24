"use client";

import { useEffect, useRef } from "react";
import { getLayerCanvas } from "@/engine/layerCanvas";
import { useEditorStore } from "@/store/useEditorStore";
import type { EditorDocument, Layer } from "@/types/editor";
import { Icon } from "../icons";

const THUMB_W = 34;
const THUMB_H = 20;

export function LayerThumb({ doc, layer }: { doc: EditorDocument; layer: Layer }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const tick = useEditorStore((s) => s.renderTick);

  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const dpr = window.devicePixelRatio || 1;
    c.width = THUMB_W * dpr;
    c.height = THUMB_H * dpr;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, THUMB_W, THUMB_H);
    const scale = Math.min(THUMB_W / doc.width, THUMB_H / doc.height);
    const w = doc.width * scale;
    const h = doc.height * scale;
    const ox = (THUMB_W - w) / 2;
    const oy = (THUMB_H - h) / 2;
    for (let y = 0; y < h; y += 4) {
      for (let x = 0; x < w; x += 4) {
        ctx.fillStyle = ((x + y) / 4) % 2 ? "#cccccc" : "#ffffff";
        ctx.fillRect(ox + x, oy + y, Math.min(4, w - x), Math.min(4, h - y));
      }
    }
    const src = getLayerCanvas(layer.id);
    if (src) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(ox, oy, w, h);
      ctx.clip();
      ctx.drawImage(src, ox + layer.x * scale, oy + layer.y * scale, layer.width * scale, layer.height * scale);
      ctx.restore();
    }
  }, [doc.width, doc.height, layer.id, layer.x, layer.y, layer.width, layer.height, tick]);

  if (layer.kind === "group") return <Icon name="folder" size={18} />;
  if (layer.kind === "text") return <Icon name="text" size={18} />;
  return <canvas ref={ref} style={{ width: THUMB_W, height: THUMB_H }} className="outline outline-line" />;
}
