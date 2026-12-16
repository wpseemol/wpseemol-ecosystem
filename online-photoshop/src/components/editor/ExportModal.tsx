"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import {
  downloadBlob,
  exportDocument,
  type ExportFormat,
} from "@/lib/exportDocument";
import { useEditorStore } from "@/store/useEditorStore";

export function ExportModal() {
  const open = useEditorStore((s) => s.exportOpen);
  const setOpen = useEditorStore((s) => s.setExportOpen);
  const doc = useEditorStore((s) =>
    s.documents.find((d) => d.id === s.activeDocumentId) ?? null,
  );
  const panelRef = useRef<HTMLDivElement>(null);
  const [format, setFormat] = useState<ExportFormat>("png");
  const [quality, setQuality] = useState(0.92);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open || !panelRef.current) return;
    gsap.fromTo(
      panelRef.current,
      { opacity: 0, y: 10, scale: 0.97 },
      { opacity: 1, y: 0, scale: 1, duration: 0.25, ease: "power3.out" },
    );
  }, [open]);

  if (!open || !doc) return null;

  const run = async () => {
    setBusy(true);
    try {
      const blob = await exportDocument(doc, format, quality);
      const ext = format === "jpg" ? "jpg" : format;
      const base = doc.name.replace(/\.[^.]+$/, "") || "export";
      downloadBlob(blob, `${base}.${ext}`);
      setOpen(false);
    } catch (err) {
      alert(err instanceof Error ? err.message : "Export failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
      <div
        ref={panelRef}
        className="w-full max-w-md rounded-2xl border border-line bg-elev p-5 shadow-2xl"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold">Export As</h2>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="rounded px-2 text-lg text-muted hover:bg-surface"
          >
            ×
          </button>
        </div>

        <p className="mb-3 text-xs text-muted">
          {doc.name} · {doc.width} × {doc.height}px
        </p>

        <div className="mb-4 grid grid-cols-3 gap-2">
          {(
            [
              ["png", "PNG"],
              ["jpg", "JPG"],
              ["webp", "WEBP"],
              ["pdf", "PDF"],
              ["json", "JSON"],
              ["wppsd", "WPPSD"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setFormat(id)}
              className={`rounded-lg border px-2 py-2 text-sm font-semibold ${
                format === id
                  ? "border-brand bg-brand/10 text-brand-ink"
                  : "border-line hover:bg-surface"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {(format === "jpg" || format === "webp") && (
          <label className="mb-4 flex items-center justify-between gap-3 text-xs">
            Quality
            <input
              type="range"
              min={0.1}
              max={1}
              step={0.01}
              value={quality}
              onChange={(e) => setQuality(+e.target.value)}
              className="flex-1"
            />
            <span className="w-10 font-mono">{Math.round(quality * 100)}%</span>
          </label>
        )}

        {(format === "json" || format === "wppsd") && (
          <p className="mb-4 text-xs text-muted">
            Saves full multi-layer project for reopening in Online Photoshop.
          </p>
        )}

        <button
          type="button"
          disabled={busy}
          onClick={() => void run()}
          className="w-full rounded-full bg-brand py-2.5 text-sm font-semibold text-white hover:bg-brand-600 disabled:opacity-60"
        >
          {busy ? "Exporting…" : "Export"}
        </button>
      </div>
    </div>
  );
}
