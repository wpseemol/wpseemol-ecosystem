"use client";

import { useState } from "react";
import { useEditorStore } from "@/store/useEditorStore";
import type { EditorDocument } from "@/types/editor";
import { FormDialog } from "./shared";

type Props = {
  doc: EditorDocument;
  x: number;
  y: number;
  layerId?: string;
  initial?: string;
  onClose: () => void;
};

export function TextLayerDialog({ doc, x, y, layerId, initial, onClose }: Props) {
  const addTextLayer = useEditorStore((s) => s.addTextLayer);
  const updateLayer = useEditorStore((s) => s.updateLayer);
  const pushHistory = useEditorStore((s) => s.pushHistory);
  const [content, setContent] = useState(initial ?? "Text");

  const submit = () => {
    const value = content.trim() || "Text";
    const existing = layerId ? doc.layers.find((l) => l.id === layerId) : null;
    if (existing?.text) {
      const lines = value.split("\n");
      const size = existing.text.fontSize;
      const longest = Math.max(...lines.map((l) => l.length), 4);
      updateLayer(existing.id, {
        name: value.slice(0, 24),
        width: Math.max(160, Math.round(longest * size * 0.65)),
        height: Math.max(size * 1.4, Math.round(lines.length * size * 1.3)),
        text: { ...existing.text, content: value },
      });
      void pushHistory("Edit text");
    } else {
      addTextLayer(x, y, value);
    }
    onClose();
  };

  return (
    <FormDialog
      title={layerId ? "Edit Text" : "New Text Layer"}
      description="Double-click a text layer on the canvas to edit it again."
      formId="text-layer-form"
      submitLabel={layerId ? "Update" : "Add Text"}
      onClose={onClose}
      onSubmit={submit}
    >
      <textarea
        autoFocus
        aria-label="Text"
        rows={3}
        maxLength={500}
        value={content}
        onChange={(e) => setContent(e.target.value)}
        className="w-full rounded-xl border border-line bg-surface p-3 text-sm text-body outline-none focus:border-brand-500"
      />
    </FormDialog>
  );
}
