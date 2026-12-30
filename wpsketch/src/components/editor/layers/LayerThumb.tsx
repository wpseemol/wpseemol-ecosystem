"use client";

import { useEffect, useRef } from "react";
import { drawLayer } from "@/engine/canvasRenderer";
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
    // Same painter as the canvas, so a shape or text layer matches the project preview.
    ctx.save();
    ctx.beginPath();
    ctx.rect(ox, oy, w, h);
    ctx.clip();
    ctx.translate(ox, oy);
    ctx.scale(scale, scale);
    drawLayer(ctx, { ...layer, visible: true });
    ctx.restore();
  }, [doc.width, doc.height, layer, tick]);

  if (layer.kind === "group") return <Icon name="folder" size={18} />;
  return <canvas ref={ref} style={{ width: THUMB_W, height: THUMB_H }} className="outline outline-line" />;
}
