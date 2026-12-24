"use client";

import { useState } from "react";
import { strokeSelection } from "@/lib/editor-ops";
import { useEditorStore } from "@/store/useEditorStore";
import { chipCls, Field, FormDialog, inputCls, toInt } from "./shared";

type Position = "inside" | "center" | "outside";

export function StrokeDialog({ onClose }: { onClose: () => void }) {
  const foreground = useEditorStore((s) => s.foreground);
  const [width, setWidth] = useState("4");
  const [color, setColor] = useState(foreground);
  const [position, setPosition] = useState<Position>("center");
  const [error, setError] = useState<string | null>(null);

  const submit = () => {
    const w = toInt(width, 1, 250);
    if (!w) return setError("Width must be between 1 and 250 px.");
    strokeSelection(w, color, position);
    onClose();
  };

  return (
    <FormDialog title="Stroke" description="Draws a line along the selection edge on the active layer." formId="stroke-form" error={error} onClose={onClose} onSubmit={submit}>
      <div className="grid grid-cols-[1fr_5rem] gap-3">
        <Field label="Width (px)">
          <input type="number" min={1} max={250} value={width} onChange={(e) => setWidth(e.target.value)} className={inputCls} />
        </Field>
        <Field label="Color">
          <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="h-10 w-full cursor-pointer rounded-xl border border-line bg-surface" />
        </Field>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {(["inside", "center", "outside"] as const).map((p) => (
          <button key={p} type="button" onClick={() => setPosition(p)} className={`${chipCls(position === p)} capitalize`}>
            {p}
          </button>
        ))}
      </div>
    </FormDialog>
  );
}
