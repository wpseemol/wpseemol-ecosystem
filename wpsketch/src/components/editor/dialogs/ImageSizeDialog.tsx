"use client";

import { useState } from "react";
import { useEditorStore } from "@/store/useEditorStore";
import type { EditorDocument } from "@/types/editor";
import { Check, Field, FormDialog, inputCls, toInt } from "./shared";

export function ImageSizeDialog({ doc, onClose }: { doc: EditorDocument; onClose: () => void }) {
  const resizeImage = useEditorStore((s) => s.resizeImage);
  const ratio = doc.width / doc.height;
  const [width, setWidth] = useState(String(doc.width));
  const [height, setHeight] = useState(String(doc.height));
  const [dpi, setDpi] = useState(String(doc.dpi));
  const [lock, setLock] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const onWidth = (v: string) => {
    setWidth(v);
    if (lock && Number(v) > 0) setHeight(String(Math.max(1, Math.round(Number(v) / ratio))));
  };
  const onHeight = (v: string) => {
    setHeight(v);
    if (lock && Number(v) > 0) setWidth(String(Math.max(1, Math.round(Number(v) * ratio))));
  };

  const submit = () => {
    const w = toInt(width, 1, 10000);
    const h = toInt(height, 1, 10000);
    const d = toInt(dpi, 1, 1200);
    if (!w || !h) return setError("Width and height must be between 1 and 10,000 px.");
    if (!d) return setError("Resolution must be between 1 and 1,200 DPI.");
    resizeImage(w, h, d);
    onClose();
  };

  return (
    <FormDialog
      title="Image Size"
      description="Resamples the image and scales every layer."
      formId="image-size-form"
      error={error}
      onClose={onClose}
      onSubmit={submit}
    >
      <div className="grid grid-cols-2 gap-3">
        <Field label="Width (px)">
          <input type="number" min={1} max={10000} value={width} onChange={(e) => onWidth(e.target.value)} className={inputCls} />
        </Field>
        <Field label="Height (px)">
          <input type="number" min={1} max={10000} value={height} onChange={(e) => onHeight(e.target.value)} className={inputCls} />
        </Field>
      </div>
      <Check label="Constrain proportions" checked={lock} onChange={setLock} />
      <Field label="Resolution (DPI)">
        <input type="number" min={1} max={1200} value={dpi} onChange={(e) => setDpi(e.target.value)} className={inputCls} />
      </Field>
    </FormDialog>
  );
}
