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
import { useEditorStore } from "@/store/useEditorStore";
import type { EditorDocument } from "@/types/editor";

const inputCls =
  "h-10 w-full rounded-xl border border-line bg-surface px-3 text-sm text-body outline-none focus:border-brand-500";
const btnStroke = "px-4! py-2! text-sm! text-body";
const btnPrimary = "px-5! py-2! text-sm!";

export function EditorDialogs() {
  const activeDialog = useEditorStore((s) => s.activeDialog);
  const setActiveDialog = useEditorStore((s) => s.setActiveDialog);
  const doc = useEditorStore((s) =>
    s.documents.find((d) => d.id === s.activeDocumentId) ?? null,
  );

  const close = () => setActiveDialog(null);

  if (!activeDialog) return null;

  return (
    <>
      {activeDialog.kind === "addGuides" && doc && (
        <AddGuidesDialog doc={doc} onClose={close} />
      )}
      {activeDialog.kind === "canvasSize" && doc && (
        <CanvasSizeDialog doc={doc} onClose={close} />
      )}
      {activeDialog.kind === "imageSize" && doc && (
        <ImageSizeDialog doc={doc} onClose={close} />
      )}
      {activeDialog.kind === "fileInfo" && doc && (
        <FileInfoDialog doc={doc} onClose={close} />
      )}
      {activeDialog.kind === "renameLayer" && doc && (
        <RenameLayerDialog doc={doc} onClose={close} />
      )}
      {activeDialog.kind === "textPrompt" && doc && (
        <TextLayerDialog
          doc={doc}
          x={activeDialog.x}
          y={activeDialog.y}
          layerId={activeDialog.layerId}
          initial={activeDialog.initial}
          onClose={close}
        />
      )}
      {activeDialog.kind === "shortcuts" && <ShortcutsDialog onClose={close} />}
    </>
  );
}

function AddGuidesDialog({
  doc,
  onClose,
}: {
  doc: EditorDocument;
  onClose: () => void;
}) {
  const addGuides = useEditorStore((s) => s.addGuides);
  const [axis, setAxis] = useState<"both" | "x" | "y">("both");
  const [unit, setUnit] = useState<"%" | "px">("%");
  const [raw, setRaw] = useState("50");
  const [replace, setReplace] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const applyPreset = (vals: string, nextUnit: "%" | "px" = "%") => {
    setUnit(nextUnit);
    setRaw(vals);
    setError(null);
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const parts = raw
      .split(/[\s,;]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const nums = parts.map((p) => Number(p));
    if (!nums.length || nums.some((n) => !Number.isFinite(n))) {
      setError("Enter one or more numbers separated by commas (e.g. 50 or 25, 50, 75).");
      return;
    }
    const items: { axis: "x" | "y"; pos: number }[] = [];
    for (const n of nums) {
      if (axis === "x" || axis === "both") {
        items.push({
          axis: "x",
          pos: unit === "%" ? (n / 100) * doc.width : n,
        });
      }
      if (axis === "y" || axis === "both") {
        items.push({
          axis: "y",
          pos: unit === "%" ? (n / 100) * doc.height : n,
        });
      }
    }
    addGuides(items, replace);
    onClose();
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>Add Guides</DialogTitle>
          <DialogDescription>
            Place cyan alignment guides in pixels or percentage of {doc.width} × {doc.height} px.
          </DialogDescription>
        </DialogHeader>
        <DialogBody>
          <form id="add-guides-form" noValidate onSubmit={submit} className="space-y-4">
            <div>
              <span className="mb-1.5 block text-xs font-semibold text-body">Orientation</span>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    ["both", "Both"],
                    ["x", "Vertical (X)"],
                    ["y", "Horizontal (Y)"],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setAxis(id)}
                    className={`h-9 rounded-xl border text-xs font-semibold transition ${
                      axis === id
                        ? "border-brand-500 bg-brand-500/15 text-brand-ink"
                        : "border-line bg-surface text-body hover:border-brand-500/60"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-[1fr_5.5rem] gap-2">
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-body">Position(s)</span>
                <input
                  value={raw}
                  onChange={(e) => {
                    setRaw(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder={unit === "%" ? "50 or 33.3, 66.7" : "100, 500"}
                  maxLength={120}
                  className={inputCls}
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-body">Unit</span>
                <select
                  value={unit}
                  onChange={(e) => setUnit(e.target.value as "%" | "px")}
                  className={inputCls}
                >
                  <option value="%">%</option>
                  <option value="px">px</option>
                </select>
              </label>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {[
                ["Center 50%", "50"],
                ["Thirds", "33.33, 66.67"],
                ["Quarters", "25, 50, 75"],
                ["5% Safe Margin", "5, 95"],
              ].map(([label, val]) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => applyPreset(val, "%")}
                  className="rounded-lg border border-line bg-surface px-2.5 py-1 text-xs text-body hover:border-brand-500"
                >
                  {label}
                </button>
              ))}
            </div>

            <label className="flex cursor-pointer items-center gap-2 text-xs text-body">
              <input
                type="checkbox"
                className="pp-check"
                checked={replace}
                onChange={(e) => setReplace(e.target.checked)}
              />
              Clear existing guides first
            </label>

            {error && <p className="text-xs font-medium text-danger">{error}</p>}
          </form>
        </DialogBody>
        <DialogFooter>
          <FlairButton type="button" variant="stroke" className={btnStroke} onClick={onClose}>
            Cancel
          </FlairButton>
          <FlairButton type="submit" form="add-guides-form" variant="primary" className={btnPrimary}>
            OK
          </FlairButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function CanvasSizeDialog({
  doc,
  onClose,
}: {
  doc: EditorDocument;
  onClose: () => void;
}) {
  const resizeCanvas = useEditorStore((s) => s.resizeCanvas);
  const [width, setWidth] = useState(String(doc.width));
  const [height, setHeight] = useState(String(doc.height));
  const [anchor, setAnchor] = useState<[ -1 | 0 | 1, -1 | 0 | 1 ]>([0, 0]);
  const [error, setError] = useState<string | null>(null);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const w = Math.round(Number(width));
    const h = Math.round(Number(height));
    if (!Number.isFinite(w) || !Number.isFinite(h) || w < 1 || h < 1 || w > 10000 || h > 10000) {
      setError("Width and height must be between 1 and 10,000 px.");
      return;
    }
    resizeCanvas(w, h, anchor[0], anchor[1]);
    onClose();
  };

  const cells: (-1 | 0 | 1)[] = [-1, 0, 1];

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>Canvas Size</DialogTitle>
          <DialogDescription>
            Current: {doc.width} × {doc.height} px. Layers stay at their pixel size.
          </DialogDescription>
        </DialogHeader>
        <DialogBody>
          <form id="canvas-size-form" noValidate onSubmit={submit} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-body">Width (px)</span>
                <input
                  type="number"
                  min={1}
                  max={10000}
                  value={width}
                  onChange={(e) => setWidth(e.target.value)}
                  className={inputCls}
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-body">Height (px)</span>
                <input
                  type="number"
                  min={1}
                  max={10000}
                  value={height}
                  onChange={(e) => setHeight(e.target.value)}
                  className={inputCls}
                />
              </label>
            </div>

            <div>
              <span className="mb-1.5 block text-xs font-semibold text-body">Anchor</span>
              <div className="mx-auto grid w-28 grid-cols-3 gap-1.5 rounded-xl border border-line bg-surface p-2">
                {cells.map((ay) =>
                  cells.map((ax) => {
                    const selected = anchor[0] === ax && anchor[1] === ay;
                    return (
                      <button
                        key={`${ax}:${ay}`}
                        type="button"
                        onClick={() => setAnchor([ax, ay])}
                        aria-label={`Anchor ${ax},${ay}`}
                        className={`h-7 rounded-md border transition ${
                          selected
                            ? "border-brand-500 bg-brand-600 text-white"
                            : "border-line bg-elev hover:border-brand-500"
                        }`}
                      >
                        {selected ? "•" : ""}
                      </button>
                    );
                  }),
                )}
              </div>
            </div>

            {error && <p className="text-xs font-medium text-danger">{error}</p>}
          </form>
        </DialogBody>
        <DialogFooter>
          <FlairButton type="button" variant="stroke" className={btnStroke} onClick={onClose}>
            Cancel
          </FlairButton>
          <FlairButton type="submit" form="canvas-size-form" variant="primary" className={btnPrimary}>
            OK
          </FlairButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ImageSizeDialog({
  doc,
  onClose,
}: {
  doc: EditorDocument;
  onClose: () => void;
}) {
  const resizeImage = useEditorStore((s) => s.resizeImage);
  const ratio = doc.width / doc.height;
  const [width, setWidth] = useState(String(doc.width));
  const [height, setHeight] = useState(String(doc.height));
  const [dpi, setDpi] = useState(String(doc.dpi));
  const [lock, setLock] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const onWidth = (v: string) => {
    setWidth(v);
    const n = Number(v);
    if (lock && Number.isFinite(n) && n > 0) {
      setHeight(String(Math.max(1, Math.round(n / ratio))));
    }
  };

  const onHeight = (v: string) => {
    setHeight(v);
    const n = Number(v);
    if (lock && Number.isFinite(n) && n > 0) {
      setWidth(String(Math.max(1, Math.round(n * ratio))));
    }
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const w = Math.round(Number(width));
    const h = Math.round(Number(height));
    const d = Math.round(Number(dpi));
    if (!Number.isFinite(w) || !Number.isFinite(h) || w < 1 || h < 1 || w > 10000 || h > 10000) {
      setError("Width and height must be between 1 and 10,000 px.");
      return;
    }
    if (!Number.isFinite(d) || d < 1 || d > 1200) {
      setError("DPI must be between 1 and 1,200.");
      return;
    }
    resizeImage(w, h, d);
    onClose();
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>Image Size</DialogTitle>
          <DialogDescription>
            Resamples the document and scales all layers proportionally.
          </DialogDescription>
        </DialogHeader>
        <DialogBody>
          <form id="image-size-form" noValidate onSubmit={submit} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-body">Width (px)</span>
                <input type="number" min={1} max={10000} value={width} onChange={(e) => onWidth(e.target.value)} className={inputCls} />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-body">Height (px)</span>
                <input type="number" min={1} max={10000} value={height} onChange={(e) => onHeight(e.target.value)} className={inputCls} />
              </label>
            </div>

            <label className="flex cursor-pointer items-center gap-2 text-xs text-body">
              <input
                type="checkbox"
                className="pp-check"
                checked={lock}
                onChange={(e) => setLock(e.target.checked)}
              />
              Constrain aspect ratio
            </label>

            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-body">Resolution (DPI)</span>
              <input type="number" min={1} max={1200} value={dpi} onChange={(e) => setDpi(e.target.value)} className={inputCls} />
            </label>

            {error && <p className="text-xs font-medium text-danger">{error}</p>}
          </form>
        </DialogBody>
        <DialogFooter>
          <FlairButton type="button" variant="stroke" className={btnStroke} onClick={onClose}>
            Cancel
          </FlairButton>
          <FlairButton type="submit" form="image-size-form" variant="primary" className={btnPrimary}>
            OK
          </FlairButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function FileInfoDialog({
  doc,
  onClose,
}: {
  doc: EditorDocument;
  onClose: () => void;
}) {
  const renameDocument = useEditorStore((s) => s.renameDocument);
  const [name, setName] = useState(doc.name);
  const [error, setError] = useState<string | null>(null);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = name.trim().replace(/[<>]/g, "");
    if (!cleaned) {
      setError("Document name is required.");
      return;
    }
    renameDocument(cleaned.slice(0, 80));
    onClose();
  };

  const mp = ((doc.width * doc.height) / 1_000_000).toFixed(2);

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>File Info</DialogTitle>
          <DialogDescription>
            Document properties and metadata for this project.
          </DialogDescription>
        </DialogHeader>
        <DialogBody>
          <form id="file-info-form" noValidate onSubmit={submit} className="space-y-4">
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-body">Document Name</span>
              <input
                value={name}
                maxLength={80}
                onChange={(e) => {
                  setName(e.target.value);
                  if (error) setError(null);
                }}
                className={inputCls}
              />
            </label>

            <div className="divide-y divide-line rounded-xl border border-line bg-surface px-3 text-xs">
              {[
                ["Dimensions", `${doc.width} × ${doc.height} px (${mp} MP)`],
                ["Resolution", `${doc.dpi} DPI`],
                ["Color Mode", `${doc.colorMode} / 8-bit`],
                ["Background", doc.background.mode],
                ["Layers", String(doc.layers.length)],
                ["Guides", String((doc.guides ?? []).length)],
                ["Slices", String((doc.slices ?? []).length)],
              ].map(([k, v]) => (
                <div key={k} className="flex items-center justify-between py-2">
                  <span className="text-body/75">{k}</span>
                  <span className="font-mono font-semibold text-body">{v}</span>
                </div>
              ))}
            </div>

            {error && <p className="text-xs font-medium text-danger">{error}</p>}
          </form>
        </DialogBody>
        <DialogFooter>
          <FlairButton type="button" variant="stroke" className={btnStroke} onClick={onClose}>
            Close
          </FlairButton>
          <FlairButton type="submit" form="file-info-form" variant="primary" className={btnPrimary}>
            Save
          </FlairButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function RenameLayerDialog({
  doc,
  onClose,
}: {
  doc: EditorDocument;
  onClose: () => void;
}) {
  const updateLayer = useEditorStore((s) => s.updateLayer);
  const pushHistory = useEditorStore((s) => s.pushHistory);
  const layer = doc.layers.find((l) => l.id === doc.activeLayerId);
  const [name, setName] = useState(layer?.name ?? "Layer");

  if (!layer) return null;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = name.trim().replace(/[<>]/g, "") || "Layer";
    updateLayer(layer.id, { name: cleaned.slice(0, 60) });
    void pushHistory("Rename layer");
    onClose();
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>Rename Layer</DialogTitle>
          <DialogDescription>Give the selected layer a clear name.</DialogDescription>
        </DialogHeader>
        <DialogBody>
          <form id="rename-layer-form" noValidate onSubmit={submit}>
            <input
              autoFocus
              value={name}
              maxLength={60}
              onChange={(e) => setName(e.target.value)}
              className={inputCls}
            />
          </form>
        </DialogBody>
        <DialogFooter>
          <FlairButton type="button" variant="stroke" className={btnStroke} onClick={onClose}>
            Cancel
          </FlairButton>
          <FlairButton type="submit" form="rename-layer-form" variant="primary" className={btnPrimary}>
            Save
          </FlairButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function TextLayerDialog({
  doc,
  x,
  y,
  layerId,
  initial,
  onClose,
}: {
  doc: EditorDocument;
  x: number;
  y: number;
  layerId?: string;
  initial?: string;
  onClose: () => void;
}) {
  const addTextLayer = useEditorStore((s) => s.addTextLayer);
  const updateLayer = useEditorStore((s) => s.updateLayer);
  const pushHistory = useEditorStore((s) => s.pushHistory);
  const [content, setContent] = useState(initial ?? "Text");

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const value = content.trim() || "Text";
    if (layerId) {
      const existing = doc.layers.find((l) => l.id === layerId);
      if (existing?.text) {
        const lines = value.split("\n");
        const longest = Math.max(...lines.map((l) => l.length), 4);
        updateLayer(layerId, {
          name: value.slice(0, 24),
          width: Math.max(160, Math.round(longest * existing.text.fontSize * 0.65)),
          height: Math.max(existing.text.fontSize * 1.4, Math.round(lines.length * existing.text.fontSize * 1.3)),
          text: { ...existing.text, content: value },
        });
        void pushHistory("Edit text");
      }
    } else {
      addTextLayer(x, y, value);
    }
    onClose();
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>{layerId ? "Edit Text Layer" : "New Text Layer"}</DialogTitle>
          <DialogDescription>
            Double-click any text layer on the canvas to edit it later.
          </DialogDescription>
        </DialogHeader>
        <DialogBody>
          <form id="text-layer-form" noValidate onSubmit={submit}>
            <textarea
              autoFocus
              rows={3}
              maxLength={500}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              className="w-full rounded-xl border border-line bg-surface p-3 text-sm text-body outline-none focus:border-brand-500"
            />
          </form>
        </DialogBody>
        <DialogFooter>
          <FlairButton type="button" variant="stroke" className={btnStroke} onClick={onClose}>
            Cancel
          </FlairButton>
          <FlairButton type="submit" form="text-layer-form" variant="primary" className={btnPrimary}>
            {layerId ? "Update" : "Add Text"}
          </FlairButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ShortcutsDialog({ onClose }: { onClose: () => void }) {
  const groups: { title: string; rows: [string, string][] }[] = [
    {
      title: "View & Navigation",
      rows: [
        ["Zoom In / Out", "Ctrl + + / Ctrl + -"],
        ["Fit The Area", "Ctrl + 0"],
        ["Pixel to Pixel (100%)", "Ctrl + 1"],
        ["Toggle Extras", "Ctrl + H"],
        ["Toggle Rulers", "Ctrl + R"],
        ["Toggle Grid", "Ctrl + '"],
        ["Toggle Snap", "Ctrl + ;"],
        ["Pan Canvas", "Hold Space + Drag"],
        ["Hide / Show Panels", "Tab"],
      ],
    },
    {
      title: "File & Editing",
      rows: [
        ["New Project", "Alt + Ctrl + N"],
        ["Open File", "Ctrl + O"],
        ["Save to Cloud", "Ctrl + S"],
        ["Export As", "Shift + Ctrl + S"],
        ["Undo / Redo", "Ctrl + Z / Shift + Ctrl + Z"],
        ["Select All / Deselect", "Ctrl + A / Ctrl + D"],
        ["Duplicate Layer", "Ctrl + J"],
        ["Merge Down", "Ctrl + E"],
      ],
    },
    {
      title: "Tools",
      rows: [
        ["Move · Marquee · Lasso · Wand", "V · M · L · W"],
        ["Crop · Eyedropper · Heal · Clone", "C · I · J · S"],
        ["Brush · Eraser · Gradient · Blur", "B · E · G · R"],
        ["Text · Pen · Shape · Hand · Zoom", "T · P · U · H · Z"],
        ["Swap / Default Colors", "X / D"],
      ],
    },
  ];

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="md">
        <DialogHeader>
          <DialogTitle>Keyboard Shortcuts</DialogTitle>
          <DialogDescription>
            Speed up editing in wpSketch with Photopea-compatible shortcuts.
          </DialogDescription>
        </DialogHeader>
        <DialogBody>
          <div className="space-y-4">
            {groups.map((g) => (
              <section key={g.title}>
                <h3 className="mb-1.5 text-xs font-semibold tracking-widest text-body/75 uppercase">
                  {g.title}
                </h3>
                <div className="divide-y divide-line rounded-xl border border-line bg-surface px-3 text-xs">
                  {g.rows.map(([label, keys]) => (
                    <div key={label} className="flex items-center justify-between gap-3 py-2">
                      <span className="text-body">{label}</span>
                      <kbd className="rounded-md border border-line bg-elev px-2 py-0.5 font-mono text-2xs text-body">
                        {keys}
                      </kbd>
                    </div>
                  ))}
                </div>
              </section>
            ))}
          </div>
        </DialogBody>
        <DialogFooter>
          <FlairButton type="button" variant="primary" className={btnPrimary} onClick={onClose}>
            Done
          </FlairButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
