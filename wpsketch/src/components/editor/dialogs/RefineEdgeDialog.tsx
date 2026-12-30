"use client";

import { useState } from "react";
import { useEditorStore } from "@/store/useEditorStore";
import { FormDialog, inputCls } from "./shared";

export function RefineEdgeDialog({ onClose }: { onClose: () => void }) {
  const feather = useEditorStore((s) => s.toolOptions.feather);
  const refineSelection = useEditorStore((s) => s.refineSelection);
  const setOpts = useEditorStore((s) => s.setToolOptions);
  const hasSelection = useEditorStore((s) => {
    const doc = s.documents.find((d) => d.id === s.activeDocumentId);
    return !!doc && doc.selection.kind !== "none";
  });
  const [soft, setSoft] = useState(feather);
  const [expand, setExpand] = useState(0);

  return (
    <FormDialog
      title="Refine Edge"
      description="Soften or grow the current selection."
      formId="refine-edge-form"
      onClose={onClose}
      onSubmit={() => {
        setOpts({ feather: soft });
        if (hasSelection) refineSelection({ feather: soft, expand });
        onClose();
      }}
    >
      <label className="block text-xs font-semibold text-body">
        Feather (px)
        <input
          type="number"
          min={0}
          max={250}
          value={soft}
          onChange={(e) => setSoft(Math.max(0, Math.min(250, Number(e.target.value) || 0)))}
          className={`${inputCls} mt-1`}
        />
      </label>
      <label className="block text-xs font-semibold text-body">
        Expand / Contract (px)
        <input
          type="number"
          min={-100}
          max={100}
          value={expand}
          onChange={(e) => setExpand(Math.max(-100, Math.min(100, Number(e.target.value) || 0)))}
          className={`${inputCls} mt-1`}
        />
      </label>
    </FormDialog>
  );
}
