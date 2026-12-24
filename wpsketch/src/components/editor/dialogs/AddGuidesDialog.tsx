"use client";

import { useState } from "react";
import { useEditorStore } from "@/store/useEditorStore";
import type { EditorDocument } from "@/types/editor";
import { Check, chipCls, Field, FormDialog, inputCls } from "./shared";

const PRESETS = [
  ["Center 50%", "50"],
  ["Thirds", "33.33, 66.67"],
  ["Quarters", "25, 50, 75"],
  ["5% Margin", "5, 95"],
] as const;

export function AddGuidesDialog({ doc, onClose }: { doc: EditorDocument; onClose: () => void }) {
  const addGuides = useEditorStore((s) => s.addGuides);
  const [axis, setAxis] = useState<"both" | "x" | "y">("both");
  const [unit, setUnit] = useState<"%" | "px">("%");
  const [raw, setRaw] = useState("50");
  const [replace, setReplace] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = () => {
    const nums = raw.split(/[\s,;]+/).filter(Boolean).map(Number);
    if (!nums.length || nums.some((n) => !Number.isFinite(n))) {
      setError("Enter one or more numbers separated by commas, e.g. 25, 50, 75.");
      return;
    }
    const items: { axis: "x" | "y"; pos: number }[] = [];
    for (const n of nums) {
      if (axis !== "y") items.push({ axis: "x", pos: unit === "%" ? (n / 100) * doc.width : n });
      if (axis !== "x") items.push({ axis: "y", pos: unit === "%" ? (n / 100) * doc.height : n });
    }
    addGuides(items, replace);
    onClose();
  };

  return (
    <FormDialog
      title="Add Guides"
      description={`Place guides in pixels or % of ${doc.width} × ${doc.height} px.`}
      formId="add-guides-form"
      error={error}
      onClose={onClose}
      onSubmit={submit}
    >
      <div className="grid grid-cols-3 gap-2">
        {(
          [
            ["both", "Both"],
            ["x", "Vertical"],
            ["y", "Horizontal"],
          ] as const
        ).map(([id, label]) => (
          <button key={id} type="button" onClick={() => setAxis(id)} className={chipCls(axis === id)}>
            {label}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-[1fr_5.5rem] gap-2">
        <Field label="Position(s)">
          <input value={raw} maxLength={120} onChange={(e) => (setRaw(e.target.value), setError(null))} className={inputCls} />
        </Field>
        <Field label="Unit">
          <select value={unit} onChange={(e) => setUnit(e.target.value as "%" | "px")} className={inputCls}>
            <option value="%">%</option>
            <option value="px">px</option>
          </select>
        </Field>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {PRESETS.map(([label, val]) => (
          <button
            key={label}
            type="button"
            onClick={() => (setUnit("%"), setRaw(val), setError(null))}
            className="rounded-lg border border-line bg-surface px-2.5 py-1 text-xs text-body hover:border-brand-500"
          >
            {label}
          </button>
        ))}
      </div>
      <Check label="Clear existing guides first" checked={replace} onChange={setReplace} />
    </FormDialog>
  );
}
