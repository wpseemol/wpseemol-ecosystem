"use client";

import { useState } from "react";
import { useEditorStore } from "@/store/useEditorStore";
import type { EditorDocument } from "@/types/editor";
import { Field, FormDialog, inputCls, toInt } from "./shared";

type Anchor = -1 | 0 | 1;
const CELLS: Anchor[] = [-1, 0, 1];

export function CanvasSizeDialog({ doc, onClose }: { doc: EditorDocument; onClose: () => void }) {
  const resizeCanvas = useEditorStore((s) => s.resizeCanvas);
  const [width, setWidth] = useState(String(doc.width));
  const [height, setHeight] = useState(String(doc.height));
  const [anchor, setAnchor] = useState<[Anchor, Anchor]>([0, 0]);
  const [error, setError] = useState<string | null>(null);

  const submit = () => {
    const w = toInt(width, 1, 10000);
    const h = toInt(height, 1, 10000);
    if (!w || !h) return setError("Width and height must be between 1 and 10,000 px.");
    resizeCanvas(w, h, anchor[0], anchor[1]);
    onClose();
  };

  return (
    <FormDialog
      title="Canvas Size"
      description={`Current: ${doc.width} × ${doc.height} px. Layers keep their pixel size.`}
      formId="canvas-size-form"
      error={error}
      onClose={onClose}
      onSubmit={submit}
    >
      <div className="grid grid-cols-2 gap-3">
        <Field label="Width (px)">
          <input type="number" min={1} max={10000} value={width} onChange={(e) => setWidth(e.target.value)} className={inputCls} />
        </Field>
        <Field label="Height (px)">
          <input type="number" min={1} max={10000} value={height} onChange={(e) => setHeight(e.target.value)} className={inputCls} />
        </Field>
      </div>
      <div>
        <span className="mb-1.5 block text-xs font-semibold text-body">Anchor</span>
        <div className="mx-auto grid w-28 grid-cols-3 gap-1.5 rounded-xl border border-line bg-surface p-2">
          {CELLS.map((ay) =>
            CELLS.map((ax) => {
              const on = anchor[0] === ax && anchor[1] === ay;
              return (
                <button
                  key={`${ax}:${ay}`}
                  type="button"
                  aria-label={`Anchor ${ax}, ${ay}`}
                  aria-pressed={on}
                  onClick={() => setAnchor([ax, ay])}
                  className={`h-7 rounded-md border ${on ? "border-brand-500 bg-brand-600" : "border-line bg-elev hover:border-brand-500"}`}
                />
              );
            }),
          )}
        </div>
      </div>
    </FormDialog>
  );
}
