"use client";

import { useState } from "react";
import { useEditorStore } from "@/store/useEditorStore";
import { chipCls, FormDialog } from "./shared";

export function FillDialog({ onClose }: { onClose: () => void }) {
  const foreground = useEditorStore((s) => s.foreground);
  const background = useEditorStore((s) => s.background);
  const fillActiveLayer = useEditorStore((s) => s.fillActiveLayer);
  const [color, setColor] = useState(foreground);

  const options: [string, string][] = [
    ["Foreground", foreground],
    ["Background", background],
    ["White", "#ffffff"],
    ["50% Gray", "#808080"],
    ["Black", "#000000"],
  ];

  return (
    <FormDialog
      title="Fill"
      description="Fills the selection, or the whole layer when nothing is selected."
      formId="fill-form"
      onClose={onClose}
      onSubmit={() => (fillActiveLayer(color), onClose())}
    >
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {options.map(([label, c]) => (
          <button key={label} type="button" onClick={() => setColor(c)} className={`${chipCls(color === c)} flex items-center gap-2 px-3`}>
            <span className="size-4 rounded border border-line" style={{ background: c }} />
            {label}
          </button>
        ))}
      </div>
      <label className="flex items-center gap-3 text-xs font-semibold text-body">
        Custom color
        <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="h-9 w-14 cursor-pointer rounded-lg border border-line bg-surface" />
      </label>
    </FormDialog>
  );
}
