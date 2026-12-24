"use client";

import { useState } from "react";
import { FlairButton } from "@/components/FlairButton";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  downloadBlob,
  exportDocument,
  type ExportFormat,
} from "@/lib/exportDocument";
import { useEditorStore } from "@/store/useEditorStore";

export function ExportModal() {
  const open = useEditorStore((s) => s.exportOpen);
  const setOpen = useEditorStore((s) => s.setExportOpen);
  const format = useEditorStore((s) => s.exportFormat);
  const openExportAs = useEditorStore((s) => s.openExportAs);
  const doc = useEditorStore((s) =>
    s.documents.find((d) => d.id === s.activeDocumentId) ?? null,
  );
  const [quality, setQuality] = useState(0.92);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open || !doc) return null;

  const run = async () => {
    setBusy(true);
    setError(null);
    try {
      const blob = await exportDocument(doc, format, quality);
      const ext = format === "jpg" ? "jpg" : format;
      const base = doc.name.replace(/\.[^.]+$/, "") || "export";
      downloadBlob(blob, `${base}.${ext}`);
      setOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Export failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>Export As</DialogTitle>
          <DialogDescription>
            {doc.name} · {doc.width} × {doc.height} px
          </DialogDescription>
        </DialogHeader>
        <DialogBody>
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
                onClick={() => openExportAs(id as ExportFormat)}
                className={`rounded-xl border px-2 py-2.5 text-sm font-semibold transition ${
                  format === id
                    ? "border-brand-500 bg-brand-500/15 text-brand-ink"
                    : "border-line bg-surface text-body hover:border-brand-500/60"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {(format === "jpg" || format === "webp") && (
            <label className="mb-3 flex items-center justify-between gap-3 text-xs text-body">
              Quality
              <input
                type="range"
                min={0.1}
                max={1}
                step={0.01}
                value={quality}
                onChange={(e) => setQuality(+e.target.value)}
                className="flex-1 accent-(--brand-500)"
              />
              <span className="w-10 text-right font-mono">{Math.round(quality * 100)}%</span>
            </label>
          )}

          {(format === "json" || format === "wppsd") && (
            <p className="text-xs text-body/75">
              Saves the full multi-layer project for reopening in wpSketch.
            </p>
          )}

          {error && <p className="mt-2 text-xs font-medium text-danger">{error}</p>}
        </DialogBody>
        <DialogFooter>
          <FlairButton
            type="button"
            variant="stroke"
            className="px-4! py-2! text-sm! text-body"
            onClick={() => setOpen(false)}
          >
            Cancel
          </FlairButton>
          <FlairButton
            disabled={busy}
            onClick={() => void run()}
            variant="primary"
            className="px-5! py-2! text-sm! disabled:opacity-60"
          >
            {busy ? "Exporting…" : `Export .${format.toUpperCase()}`}
          </FlairButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
