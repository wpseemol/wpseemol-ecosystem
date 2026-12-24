"use client";

import { useState } from "react";
import { useEditorStore } from "@/store/useEditorStore";
import type { EditorDocument } from "@/types/editor";
import { FormDialog, inputCls } from "./shared";

export function RenameLayerDialog({ doc, onClose }: { doc: EditorDocument; onClose: () => void }) {
  const updateLayer = useEditorStore((s) => s.updateLayer);
  const pushHistory = useEditorStore((s) => s.pushHistory);
  const layer = doc.layers.find((l) => l.id === doc.activeLayerId);
  const [name, setName] = useState(layer?.name ?? "Layer");
  if (!layer) return null;

  const submit = () => {
    updateLayer(layer.id, { name: (name.replace(/[<>]/g, "").trim() || "Layer").slice(0, 60) });
    void pushHistory("Rename layer");
    onClose();
  };

  return (
    <FormDialog title="Rename Layer" description="Give the selected layer a clear name." formId="rename-layer-form" submitLabel="Save" onClose={onClose} onSubmit={submit}>
      <input autoFocus aria-label="Layer name" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} className={inputCls} />
    </FormDialog>
  );
}
