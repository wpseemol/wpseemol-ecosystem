"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { getLayerCanvas } from "@/engine/layerCanvas";
import { useEditorStore } from "@/store/useEditorStore";
import type { BlendMode, EditorDocument, Layer, LayerEffect } from "@/types/editor";
import { IconBtn, RangeDrop } from "./controls";
import { Icon, type IconName } from "./icons";

const BLENDS: { id: BlendMode; label: string }[] = [
  { id: "normal", label: "Normal" },
  { id: "multiply", label: "Multiply" },
  { id: "screen", label: "Screen" },
  { id: "overlay", label: "Overlay" },
  { id: "darken", label: "Darken" },
  { id: "lighten", label: "Lighten" },
];

const SWATCHES = [
  "#000000", "#1f1f1f", "#3d3d3d", "#5c5c5c", "#7a7a7a", "#999999", "#b8b8b8", "#d6d6d6", "#f5f5f5", "#ffffff",
  "#ff0000", "#ff6a00", "#ffd800", "#b6ff00", "#4cff00", "#00ff21", "#00ff90", "#00ffff", "#0094ff", "#0026ff",
  "#4800ff", "#b200ff", "#ff00dc", "#ff006e", "#7f0000", "#7f3300", "#7f6a00", "#5b7f00", "#007f0e", "#007f7f",
  "#004a7f", "#00137f", "#21007f", "#57007f", "#7f006e", "#7f0037", "#1b63ff", "#0b4ae6", "#0a39b4", "#071640",
  "#85a6ff", "#ecf2ff", "#d6455d", "#2f9e6b", "#f5c542", "#8b5cf6", "#ff6b35", "#00c2a8", "#e8ecf4", "#0a1020",
];

type Flyout = "info" | "adjust" | "brush" | "character" | "style";

const FLY_GROUPS: { id: Flyout; icon: IconName; title: string }[][] = [
  [
    { id: "info", icon: "info", title: "Info" },
    { id: "adjust", icon: "sliders", title: "Adjustments" },
  ],
  [{ id: "brush", icon: "brush", title: "Brush" }],
  [
    { id: "character", icon: "character", title: "Character" },
    { id: "style", icon: "fx", title: "Layer Style" },
  ],
];

export function RightPanels() {
  const collapsed = useEditorStore((s) => s.panelsCollapsed);
  const flyout = useEditorStore((s) => s.activeFlyout);
  const setFlyout = useEditorStore((s) => s.setActiveFlyout);
  const topTab = useEditorStore((s) => s.topTab);
  const setTopTab = useEditorStore((s) => s.setTopTab);
  const layerTab = useEditorStore((s) => s.layerTab);
  const setLayerTab = useEditorStore((s) => s.setLayerTab);
  const panelsHidden = useEditorStore((s) => s.panelsHidden);
  const setPanelsHidden = useEditorStore((s) => s.setPanelsHidden);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!flyout) return;
    const close = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest("[role='menu']")) return;
      if (!rootRef.current?.contains(target as Node)) setFlyout(null);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setFlyout(null);
    document.addEventListener("pointerdown", close);
    window.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", close);
      window.removeEventListener("keydown", esc);
    };
  }, [flyout, setFlyout]);

  return (
    <div ref={rootRef} className="relative flex shrink-0 border-l border-line bg-pp-app text-[13px] text-pp-text">
      <div className="flex w-9.75 shrink-0 flex-col pt-3.75">
        {FLY_GROUPS.map((group, gi) => (
          <div key={gi} className={gi ? "mt-2.75" : ""}>
            {group.map((f) => (
              <IconBtn
                key={f.id}
                icon={f.icon}
                title={f.title}
                active={flyout === f.id}
                onClick={() => setFlyout(flyout === f.id ? null : f.id)}
                className="mb-1 ml-1 h-7 w-8"
              />
            ))}
          </div>
        ))}
      </div>

      {flyout && (
        <div className="absolute top-3.75 right-full z-40 w-64 border border-line bg-pp-app shadow-2xl">
          <PanelHead tabs={[{ id: flyout, label: FLY_GROUPS.flat().find((f) => f.id === flyout)!.title }]} active={flyout} onClose={() => setFlyout(null)} />
          <div className="max-h-[70vh] overflow-y-auto p-2.5 scrollbar-none">
            {flyout === "info" && <InfoPanel />}
            {flyout === "adjust" && <AdjustPanel />}
            {flyout === "brush" && <BrushPanel />}
            {flyout === "character" && <CharacterPanel />}
            {flyout === "style" && <StylePanel />}
          </div>
        </div>
      )}

      {panelsHidden ? (
        <button
          type="button"
          onClick={() => setPanelsHidden(false)}
          className="flex w-2.75 flex-col items-center bg-pp-deep pt-1 text-pp-dim hover:text-pp-text"
          title="Show panels"
          aria-label="Show panels"
        >
          <span className="text-2xs leading-none">«</span>
        </button>
      ) : (
        <div className="flex w-68 shrink-0 flex-col pl-1">
          <button
            type="button"
            onClick={() => setPanelsHidden(true)}
            className="flex h-2.75 shrink-0 items-center justify-end bg-pp-deep pr-2 text-[9px] leading-none text-pp-dim hover:text-pp-text"
            title="Collapse panels"
            aria-label="Collapse panels"
          >
            » «
          </button>

          {!collapsed.history && (
            <div className="flex h-47.5 shrink-0 flex-col">
              <PanelHead
                tabs={[
                  { id: "history", label: "History" },
                  { id: "swatches", label: "Swatches" },
                ]}
                active={topTab}
                onSelect={(id) => setTopTab(id as typeof topTab)}
              />
              <div className="min-h-0 flex-1 overflow-y-auto scrollbar-none">
                {topTab === "history" ? <HistoryList /> : <SwatchGrid />}
              </div>
            </div>
          )}

          {!collapsed.layers && (
            <div className="mt-1 flex min-h-0 flex-1 flex-col">
              <PanelHead
                tabs={[
                  { id: "layers", label: "Layers" },
                  { id: "channels", label: "Channels" },
                  { id: "paths", label: "Paths" },
                ]}
                active={layerTab}
                onSelect={(id) => setLayerTab(id as typeof layerTab)}
              />
              {layerTab === "layers" && <LayersPanel onFx={() => setFlyout("style")} onAdjust={() => setFlyout("adjust")} />}
              {layerTab === "channels" && <ChannelsPanel />}
              {layerTab === "paths" && (
                <p className="p-3 text-pp-dim">Paths drawn with the Pen tool become shape layers — find them in Layers.</p>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function PanelHead({
  tabs,
  active,
  onSelect,
  onClose,
}: {
  tabs: { id: string; label: string }[];
  active: string;
  onSelect?: (id: string) => void;
  onClose?: () => void;
}) {
  return (
    <div className="flex h-6.5 shrink-0 items-stretch bg-pp-deep">
      {tabs.map((t) => (
        <button
          key={t.id}
          type="button"
          onClick={() => onSelect?.(t.id)}
          className={`px-1.75 ${
            t.id === active
              ? "bg-pp-app text-pp-text shadow-[inset_0_2px_0_var(--brand-500)]"
              : "text-pp-dim hover:text-pp-text"
          }`}
        >
          {t.label}
        </button>
      ))}
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Close panel"
          className="ml-auto grid w-6.5 place-items-center text-pp-dim hover:text-pp-text"
        >
          <Icon name="close" size={12} strokeWidth={2} />
        </button>
      )}
    </div>
  );
}

function useActiveDoc() {
  return useEditorStore((s) => s.documents.find((d) => d.id === s.activeDocumentId) ?? null);
}

export function HistoryList() {
  const history = useEditorStore((s) => s.history);
  const historyIndex = useEditorStore((s) => s.historyIndex);
  const jumpHistory = useEditorStore((s) => s.jumpHistory);

  if (!history.length) return <p className="px-2 py-1.5 text-pp-dim">No history yet</p>;
  return (
    <ul>
      {history.map((h, i) => (
        <li key={h.id}>
          <button
            type="button"
            onClick={() => void jumpHistory(i)}
            className={`flex h-6.75 w-full items-center gap-2 px-2 text-left ${
              i === historyIndex ? "bg-pp-sel" : i > historyIndex ? "text-pp-dim/60 hover:bg-pp-raise/50" : "hover:bg-pp-raise/50"
            }`}
          >
            <Icon name="history" size={14} className="shrink-0 opacity-70" />
            <span className="truncate">{h.label}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

export function SwatchGrid() {
  const foreground = useEditorStore((s) => s.foreground);
  const setForeground = useEditorStore((s) => s.setForeground);
  return (
    <div className="p-1.5">
      <div className="mb-1.5 flex items-center gap-1.5">
        <span className="relative size-6.5 shrink-0 border border-line" style={{ background: foreground }}>
          <input
            type="color"
            value={foreground}
            onChange={(e) => setForeground(e.target.value)}
            className="absolute inset-0 size-full cursor-pointer opacity-0"
            aria-label="Foreground color"
          />
        </span>
        <input
          value={foreground}
          onChange={(e) => setForeground(e.target.value)}
          className="pp-field w-24 font-mono"
          aria-label="Foreground hex"
        />
      </div>
      <div className="grid grid-cols-10 gap-px">
        {SWATCHES.map((c) => (
          <button
            key={c}
            type="button"
            title={c}
            aria-label={c}
            onClick={() => setForeground(c)}
            className={`aspect-square ${foreground.toLowerCase() === c ? "outline-2 -outline-offset-1 outline-brand-500" : ""}`}
            style={{ background: c }}
          />
        ))}
      </div>
    </div>
  );
}

export function LayersPanel({ onFx, onAdjust, touch }: { onFx: () => void; onAdjust: () => void; touch?: boolean }) {
  const doc = useActiveDoc();
  const addRasterLayer = useEditorStore((s) => s.addRasterLayer);
  const addGroup = useEditorStore((s) => s.addGroup);
  const duplicateLayer = useEditorStore((s) => s.duplicateLayer);
  const deleteLayer = useEditorStore((s) => s.deleteLayer);
  const setActiveLayer = useEditorStore((s) => s.setActiveLayer);
  const setLayerVisibility = useEditorStore((s) => s.setLayerVisibility);
  const setLayerLock = useEditorStore((s) => s.setLayerLock);
  const setLayerOpacity = useEditorStore((s) => s.setLayerOpacity);
  const setBlendMode = useEditorStore((s) => s.setBlendMode);
  const reorderLayers = useEditorStore((s) => s.reorderLayers);
  const [dragFrom, setDragFrom] = useState<number | null>(null);

  const active = doc?.layers.find((l) => l.id === doc.activeLayerId);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="shrink-0 space-y-1 px-0.5 pt-1 pb-1.5">
        <div className="flex items-center gap-1.5">
          <select
            value={active?.blendMode ?? "normal"}
            disabled={!active}
            onChange={(e) => active && setBlendMode(active.id, e.target.value as BlendMode)}
            className="pp-field w-26.75"
            aria-label="Blend mode"
          >
            {BLENDS.map((b) => (
              <option key={b.id} value={b.id}>
                {b.label}
              </option>
            ))}
          </select>
          <RangeDrop
            label="Opacity"
            unit="%"
            value={active?.opacity ?? 100}
            min={0}
            max={100}
            onChange={(v) => active && setLayerOpacity(active.id, v)}
          />
        </div>
        <div className="flex h-5.5 items-center gap-1.5 pl-0.5">
          <span>Lock:</span>
          <IconBtn
            icon="lock"
            title="Lock all"
            size={14}
            className="size-5.5"
            active={!!active?.locked}
            disabled={!active}
            onClick={() => active && setLayerLock(active.id, !active.locked)}
          />
        </div>
      </div>

      <ul className="min-h-0 flex-1 overflow-y-auto scrollbar-none">
        {doc?.layers.map((layer, index) => {
          const selected = layer.id === doc.activeLayerId;
          return (
            <li
              key={layer.id}
              draggable
              onDragStart={() => setDragFrom(index)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => {
                if (dragFrom != null && dragFrom !== index) reorderLayers(dragFrom, index);
                setDragFrom(null);
              }}
              className={`flex ${touch ? "h-12" : "h-7.25"} items-center border-b border-line ${selected ? "bg-pp-sel" : "hover:bg-pp-raise/40"}`}
            >
              <button
                type="button"
                className="grid h-full w-7 shrink-0 place-items-center"
                onClick={() => setLayerVisibility(layer.id, !layer.visible)}
                title={layer.visible ? "Hide layer" : "Show layer"}
                aria-label={layer.visible ? "Hide layer" : "Show layer"}
              >
                {layer.visible && <Icon name="eye" size={16} />}
              </button>
              <button
                type="button"
                className="flex h-full min-w-0 flex-1 items-center text-left"
                onClick={() => setActiveLayer(layer.id)}
                onDoubleClick={() => {
                  setActiveLayer(layer.id);
                  useEditorStore.getState().setActiveDialog({ kind: "renameLayer" });
                }}
              >
                <span className={`grid h-full w-10 shrink-0 place-items-center ${selected ? "bg-black/25" : ""}`}>
                  <LayerThumb doc={doc} layer={layer} />
                </span>
                <span className="truncate px-1.75">{layer.name}</span>
              </button>
              {layer.locked && (
                <button
                  type="button"
                  className="grid h-full w-5 shrink-0 place-items-center text-pp-dim hover:text-pp-text"
                  onClick={() => setLayerLock(layer.id, false)}
                  title="Unlock"
                  aria-label="Unlock layer"
                >
                  <Icon name="lock" size={12} />
                </button>
              )}
            </li>
          );
        })}
      </ul>

      <div className={`flex shrink-0 items-center justify-end border-t border-line pr-2 ${touch ? "h-13 gap-1" : "h-6.75 gap-1.5"}`}>
        <IconBtn icon="fx" title="Layer Style" size={touch ? 20 : 15} className={touch ? "size-11 rounded-xl" : "h-5.5 w-4.75"} disabled={!active} onClick={onFx} />
        <IconBtn icon="adjust" title="Adjustments" size={touch ? 20 : 15} className={touch ? "size-11 rounded-xl" : "h-5.5 w-4.75"} disabled={!active} onClick={onAdjust} />
        <IconBtn icon="folder" title="New Folder" size={touch ? 20 : 15} className={touch ? "size-11 rounded-xl" : "h-5.5 w-4.75"} onClick={() => addGroup()} />
        <IconBtn icon="duplicate" title="Duplicate Layer" size={touch ? 20 : 15} className={touch ? "size-11 rounded-xl" : "h-5.5 w-4.75"} disabled={!active} onClick={() => duplicateLayer()} />
        <IconBtn icon="newLayer" title="New Layer" size={touch ? 20 : 15} className={touch ? "size-11 rounded-xl" : "h-5.5 w-4.75"} onClick={() => addRasterLayer()} />
        <IconBtn icon="trash" title="Delete" size={touch ? 20 : 15} className={touch ? "size-11 rounded-xl" : "h-5.5 w-4.75"} disabled={!active} onClick={() => deleteLayer()} />
      </div>
    </div>
  );
}

const THUMB_W = 34;
const THUMB_H = 20;

function LayerThumb({ doc, layer }: { doc: EditorDocument; layer: Layer }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const tick = useEditorStore((s) => s.renderTick);

  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const dpr = window.devicePixelRatio || 1;
    c.width = THUMB_W * dpr;
    c.height = THUMB_H * dpr;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, THUMB_W, THUMB_H);
    const scale = Math.min(THUMB_W / doc.width, THUMB_H / doc.height);
    const w = doc.width * scale;
    const h = doc.height * scale;
    const ox = (THUMB_W - w) / 2;
    const oy = (THUMB_H - h) / 2;
    for (let y = 0; y < h; y += 4) {
      for (let x = 0; x < w; x += 4) {
        ctx.fillStyle = ((x + y) / 4) % 2 ? "#cccccc" : "#ffffff";
        ctx.fillRect(ox + x, oy + y, Math.min(4, w - x), Math.min(4, h - y));
      }
    }
    const src = getLayerCanvas(layer.id);
    if (src) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(ox, oy, w, h);
      ctx.clip();
      ctx.drawImage(src, ox + layer.x * scale, oy + layer.y * scale, layer.width * scale, layer.height * scale);
      ctx.restore();
    }
  }, [doc.width, doc.height, layer.id, layer.x, layer.y, layer.width, layer.height, tick]);

  if (layer.kind === "group") return <Icon name="folder" size={18} />;
  if (layer.kind === "text") return <Icon name="text" size={18} />;
  return <canvas ref={ref} style={{ width: THUMB_W, height: THUMB_H }} className="outline outline-line" />;
}

function ChannelsPanel() {
  const rows: { name: string; key: string; tint: string }[] = [
    { name: "RGB", key: "Ctrl+2", tint: "linear-gradient(135deg,#ff3b3b,#3bff6b 50%,#3b7bff)" },
    { name: "Red", key: "Ctrl+3", tint: "#d43b3b" },
    { name: "Green", key: "Ctrl+4", tint: "#3bb35a" },
    { name: "Blue", key: "Ctrl+5", tint: "#3b6bd4" },
  ];
  return (
    <ul className="pt-1">
      {rows.map((r, i) => (
        <li key={r.name} className={`flex h-7.25 items-center border-b border-line ${i === 0 ? "bg-pp-sel" : ""}`}>
          <span className="grid w-7 place-items-center">
            <Icon name="eye" size={16} />
          </span>
          <span className="mr-2 h-5 w-8.5 outline outline-line" style={{ background: r.tint }} />
          <span className="flex-1">{r.name}</span>
          <span className="pr-2 text-pp-dim">{r.key}</span>
        </li>
      ))}
    </ul>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-2 py-0.5">
      <span className="text-pp-dim">{label}</span>
      <span className="font-mono">{children}</span>
    </div>
  );
}

export function InfoPanel() {
  const doc = useActiveDoc();
  const zoom = useEditorStore((s) => s.viewport.zoom);
  if (!doc) return <p className="text-pp-dim">No document open</p>;
  const active = doc.layers.find((l) => l.id === doc.activeLayerId);
  return (
    <div>
      <Row label="Document">{doc.width} × {doc.height} px</Row>
      <Row label="Resolution">{doc.dpi} dpi</Row>
      <Row label="Layers">{doc.layers.length}</Row>
      <Row label="Zoom">{Math.round(zoom * 100)}%</Row>
      {active && (
        <>
          <div className="my-1.5 h-px bg-pp-deep" />
          <Row label="Layer">{active.name}</Row>
          <Row label="Position">
            {Math.round(active.x)}, {Math.round(active.y)}
          </Row>
          <Row label="Size">
            {Math.round(active.width)} × {Math.round(active.height)}
          </Row>
        </>
      )}
    </div>
  );
}

const FILTERS = [
  ["blur", "Blur", 4],
  ["sharpen", "Sharpen", 1],
  ["grayscale", "Grayscale", undefined],
  ["invert", "Invert", undefined],
  ["sepia", "Sepia", undefined],
  ["vignette", "Vignette", 0.55],
  ["hue", "Hue +30°", 30],
  ["saturation", "Saturation +25", 25],
] as const;

function PPButton({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="h-6.5 bg-pp-raise px-2 hover:bg-brand-600 hover:text-white"
    >
      {children}
    </button>
  );
}

export function AdjustPanel() {
  const applyFilter = useEditorStore((s) => s.applyFilter);
  const [bright, setBright] = useState(0);
  const [contrast, setContrast] = useState(0);
  return (
    <div className="space-y-2.5">
      <Slider label="Brightness" value={bright} onChange={setBright} onCommit={(v) => v && void applyFilter("brightness", v)} />
      <Slider label="Contrast" value={contrast} onChange={setContrast} onCommit={(v) => v && void applyFilter("contrast", v)} />
      <div className="flex flex-wrap gap-1">
        {FILTERS.map(([id, label, amount]) => (
          <PPButton key={id} onClick={() => void applyFilter(id, amount)}>
            {label}
          </PPButton>
        ))}
      </div>
    </div>
  );
}

function Slider({
  label,
  value,
  onChange,
  onCommit,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  onCommit: (v: number) => void;
}) {
  return (
    <label className="block">
      <span className="flex justify-between">
        {label}
        <span className="font-mono text-pp-dim">{value}</span>
      </span>
      <input
        type="range"
        min={-100}
        max={100}
        value={value}
        onChange={(e) => onChange(+e.target.value)}
        onPointerUp={() => {
          onCommit(value);
          onChange(0);
        }}
        className="mt-1 w-full accent-(--brand-500)"
      />
    </label>
  );
}

export function BrushPanel() {
  const opts = useEditorStore((s) => s.toolOptions);
  const setOpts = useEditorStore((s) => s.setToolOptions);
  return (
    <div className="space-y-2">
      <RangeDrop label="Size" unit="px" value={opts.brushSize} min={1} max={500} onChange={(v) => setOpts({ brushSize: v })} />
      <RangeDrop label="Hardness" unit="%" value={opts.brushHardness} min={0} max={100} onChange={(v) => setOpts({ brushHardness: v })} />
      <RangeDrop label="Opacity" unit="%" value={opts.brushOpacity} min={1} max={100} onChange={(v) => setOpts({ brushOpacity: v })} />
      <RangeDrop label="Flow" unit="%" value={opts.brushFlow} min={1} max={100} onChange={(v) => setOpts({ brushFlow: v })} />
      <div className="grid place-items-center border border-line bg-pp-deep py-3">
        <span
          className="rounded-full bg-pp-text"
          style={{
            width: Math.min(60, Math.max(2, opts.brushSize / 2)),
            height: Math.min(60, Math.max(2, opts.brushSize / 2)),
            opacity: opts.brushOpacity / 100,
            filter: `blur(${((100 - opts.brushHardness) / 100) * 4}px)`,
          }}
        />
      </div>
    </div>
  );
}

export function CharacterPanel() {
  const opts = useEditorStore((s) => s.toolOptions);
  const setOpts = useEditorStore((s) => s.setToolOptions);
  return (
    <div className="space-y-2">
      <select value={opts.fontFamily} onChange={(e) => setOpts({ fontFamily: e.target.value })} className="pp-field w-full" aria-label="Font">
        <option value="Manrope, sans-serif">Manrope</option>
        <option value="Bricolage Grotesque, sans-serif">Bricolage</option>
        <option value="JetBrains Mono, monospace">JetBrains Mono</option>
        <option value="Georgia, serif">Georgia</option>
      </select>
      <RangeDrop label="Size" unit="px" value={opts.fontSize} min={8} max={400} onChange={(v) => setOpts({ fontSize: v })} />
      <div className="flex items-center gap-1">
        <IconBtn icon="bold" title="Bold" active={opts.fontBold} onClick={() => setOpts({ fontBold: !opts.fontBold })} />
        <IconBtn icon="italic" title="Italic" active={opts.fontItalic} onClick={() => setOpts({ fontItalic: !opts.fontItalic })} />
        <span className="w-2" />
        <IconBtn icon="textLeft" title="Left align" active={opts.textAlign === "left"} onClick={() => setOpts({ textAlign: "left" })} />
        <IconBtn icon="textCenter" title="Center" active={opts.textAlign === "center"} onClick={() => setOpts({ textAlign: "center" })} />
        <IconBtn icon="textRight" title="Right align" active={opts.textAlign === "right"} onClick={() => setOpts({ textAlign: "right" })} />
      </div>
      <label className="flex items-center gap-2">
        Color:
        <input type="color" value={opts.textColor} onChange={(e) => setOpts({ textColor: e.target.value })} className="h-6.5 w-10 cursor-pointer border border-line bg-transparent" />
      </label>
    </div>
  );
}

export function StylePanel() {
  const doc = useActiveDoc();
  const setLayerEffects = useEditorStore((s) => s.setLayerEffects);
  const active = doc?.layers.find((l) => l.id === doc.activeLayerId);
  if (!active) return <p className="text-pp-dim">Select a layer first.</p>;
  return <EffectsEditor effects={active.effects} onChange={(e) => setLayerEffects(active.id, e)} />;
}

function EffectsEditor({ effects, onChange }: { effects: LayerEffect; onChange: (e: LayerEffect) => void }) {
  return (
    <div className="space-y-1.5">
      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          className="pp-check"
          checked={!!effects.dropShadow?.enabled}
          onChange={(e) =>
            onChange({
              ...effects,
              dropShadow: {
                enabled: e.target.checked,
                color: effects.dropShadow?.color ?? "rgba(0,0,0,0.45)",
                blur: effects.dropShadow?.blur ?? 12,
                offsetX: effects.dropShadow?.offsetX ?? 0,
                offsetY: effects.dropShadow?.offsetY ?? 6,
                opacity: effects.dropShadow?.opacity ?? 70,
              },
            })
          }
        />
        Drop Shadow
      </label>
      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          className="pp-check"
          checked={!!effects.stroke?.enabled}
          onChange={(e) =>
            onChange({
              ...effects,
              stroke: {
                enabled: e.target.checked,
                color: effects.stroke?.color ?? "#1b63ff",
                width: effects.stroke?.width ?? 2,
              },
            })
          }
        />
        Stroke
      </label>
      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          className="pp-check"
          checked={!!effects.outerGlow?.enabled}
          onChange={(e) =>
            onChange({
              ...effects,
              outerGlow: {
                enabled: e.target.checked,
                color: effects.outerGlow?.color ?? "#1b63ff",
                blur: effects.outerGlow?.blur ?? 16,
                opacity: effects.outerGlow?.opacity ?? 60,
              },
            })
          }
        />
        Outer Glow
      </label>
    </div>
  );
}
