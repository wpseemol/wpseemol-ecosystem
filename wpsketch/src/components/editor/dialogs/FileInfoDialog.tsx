"use client";

import { useState } from "react";
import { useEditorStore } from "@/store/useEditorStore";
import type { EditorDocument } from "@/types/editor";
import { Field, FormDialog, InfoRows, inputCls } from "./shared";

export function FileInfoDialog({ doc, onClose }: { doc: EditorDocument; onClose: () => void }) {
  const renameDocument = useEditorStore((s) => s.renameDocument);
  const [name, setName] = useState(doc.name);
  const [error, setError] = useState<string | null>(null);

  const submit = () => {
    const cleaned = name.replace(/[<>]/g, "").trim();
    if (!cleaned) return setError("Document name is required.");
    renameDocument(cleaned.slice(0, 80));
    onClose();
  };

  return (
    <FormDialog title="File Info" description="Document name and properties." formId="file-info-form" submitLabel="Save" error={error} onClose={onClose} onSubmit={submit}>
      <Field label="Document name">
        <input value={name} maxLength={80} onChange={(e) => (setName(e.target.value), setError(null))} className={inputCls} />
      </Field>
      <InfoRows
        rows={[
          ["Dimensions", `${doc.width} × ${doc.height} px`],
          ["Resolution", `${doc.dpi} DPI`],
          ["Color mode", `${doc.colorMode} · 8-bit`],
          ["Background", doc.background.mode],
          ["Layers", String(doc.layers.length)],
          ["Guides", String(doc.guides?.length ?? 0)],
          ["Slices", String(doc.slices?.length ?? 0)],
        ]}
      />
    </FormDialog>
  );
}
