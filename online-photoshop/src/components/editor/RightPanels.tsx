"use client";

import { useState } from "react";
import { useEditorStore } from "@/store/useEditorStore";
import type { BlendMode, LayerEffect } from "@/types/editor";

const BLENDS: BlendMode[] = [
  "normal",
  "multiply",
  "screen",
  "overlay",
  "darken",
  "lighten",
];

const SWATCHES = [
  "#000000",
  "#ffffff",
  "#1b63ff",
  "#0b4ae6",
  "#d6455d",
  "#2f9e6b",
  "#f5c542",
  "#8b5cf6",
  "#0a1020",
  "#e8ecf4",
  "#ff6b35",
  "#00c2a8",
];

export function RightPanels() {
  const history = useEditorStore((s) => s.history);
  const historyIndex = useEditorStore((s) => s.historyIndex);
  const jumpHistory = useEditorStore((s) => s.jumpHistory);
  const collapsed = useEditorStore((s) => s.panelsCollapsed);
  const togglePanel = useEditorStore((s) => s.togglePanel);
  const foreground = useEditorStore((s) => s.foreground);
  const setForeground = useEditorStore((s) => s.setForeground);
  const applyFilter = useEditorStore((s) => s.applyFilter);
  const doc = useEditorStore((s) =>
    s.documents.find((d) => d.id === s.activeDocumentId) ?? null,
  );
  const addRasterLayer = useEditorStore((s) => s.addRasterLayer);
  const addGroup = useEditorStore((s) => s.addGroup);
  const duplicateLayer = useEditorStore((s) => s.duplicateLayer);
  const deleteLayer = useEditorStore((s) => s.deleteLayer);
  const setActiveLayer = useEditorStore((s) => s.setActiveLayer);
  const setLayerVisibility = useEditorStore((s) => s.setLayerVisibility);
  const setLayerLock = useEditorStore((s) => s.setLayerLock);
  const setLayerOpacity = useEditorStore((s) => s.setLayerOpacity);
  const setBlendMode = useEditorStore((s) => s.setBlendMode);
  const setLayerEffects = useEditorStore((s) => s.setLayerEffects);
  const reorderLayers = useEditorStore((s) => s.reorderLayers);
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const [bright, setBright] = useState(0);
  const [contrast, setContrast] = useState(0);

  const active = doc?.layers.find((l) => l.id === doc.activeLayerId);

  return (
    <div className="flex w-[280px] shrink-0 flex-col overflow-hidden border-l border-line bg-elev">
      <Panel
        title="History"
        collapsed={collapsed.history}
        onToggle={() => togglePanel("history")}
      >
        <ul className="max-h-36 space-y-0.5 overflow-y-auto text-xs">
          {history.map((h, i) => (
            <li key={h.id}>
              <button
                type="button"
                onClick={() => void jumpHistory(i)}
                className={`block w-full rounded px-2 py-1 text-left ${
                  i === historyIndex
                    ? "bg-brand/15 font-semibold text-brand-ink"
                    : i > historyIndex
                      ? "text-muted/50"
                      : "hover:bg-surface"
                }`}
              >
                {h.label}
              </button>
            </li>
          ))}
          {!history.length && (
            <li className="px-2 py-1 text-muted">No history yet</li>
          )}
        </ul>
      </Panel>

      <Panel
        title="Swatches"
        collapsed={collapsed.swatches}
        onToggle={() => togglePanel("swatches")}
      >
        <div className="mb-2 flex items-center gap-2">
          <input
            type="color"
            value={foreground}
            onChange={(e) => setForeground(e.target.value)}
            className="h-8 w-10 cursor-pointer rounded border border-line"
          />
          <input
            value={foreground}
            onChange={(e) => setForeground(e.target.value)}
            className="flex-1 rounded border border-line bg-surface px-2 py-1 font-mono text-xs outline-none"
          />
        </div>
        <div className="grid grid-cols-6 gap-1">
          {SWATCHES.map((c) => (
            <button
              key={c}
              type="button"
              title={c}
              onClick={() => setForeground(c)}
              className="h-6 rounded border border-line"
              style={{ background: c }}
            />
          ))}
        </div>
      </Panel>

      <Panel
        title="Adjustments"
        collapsed={collapsed.adjustments}
        onToggle={() => togglePanel("adjustments")}
      >
        <div className="space-y-2 text-xs">
          <label className="flex items-center justify-between gap-2">
            Brightness
            <input
              type="range"
              min={-100}
              max={100}
              value={bright}
              onChange={(e) => setBright(+e.target.value)}
              onMouseUp={() => void applyFilter("brightness", bright)}
            />
          </label>
          <label className="flex items-center justify-between gap-2">
            Contrast
            <input
              type="range"
              min={-100}
              max={100}
              value={contrast}
              onChange={(e) => setContrast(+e.target.value)}
              onMouseUp={() => void applyFilter("contrast", contrast)}
            />
          </label>
          <div className="flex flex-wrap gap-1">
            {(
              [
                ["blur", "Blur"],
                ["sharpen", "Sharpen"],
                ["grayscale", "Grayscale"],
                ["invert", "Invert"],
                ["sepia", "Sepia"],
                ["vignette", "Vignette"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => void applyFilter(id)}
                className="rounded border border-line bg-surface px-2 py-1 hover:border-brand"
              >
                {label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => void applyFilter("hue", 30)}
              className="rounded border border-line bg-surface px-2 py-1 hover:border-brand"
            >
              Hue
            </button>
            <button
              type="button"
              onClick={() => void applyFilter("saturation", 25)}
              className="rounded border border-line bg-surface px-2 py-1 hover:border-brand"
            >
              Saturate
            </button>
          </div>
        </div>
      </Panel>

      <Panel
        title="Layers"
        collapsed={collapsed.layers}
        onToggle={() => togglePanel("layers")}
        grow
      >
        <div className="mb-2 flex flex-wrap gap-1">
          <IconBtn title="New layer" onClick={() => addRasterLayer()}>
            +
          </IconBtn>
          <IconBtn title="Group" onClick={() => addGroup()}>
            ⌂
          </IconBtn>
          <IconBtn title="Duplicate" onClick={() => duplicateLayer()}>
            ⧉
          </IconBtn>
          <IconBtn title="Delete" onClick={() => deleteLayer()}>
            ⌫
          </IconBtn>
        </div>

        {active && (
          <div className="mb-2 space-y-1 border-b border-line pb-2 text-xs">
            <label className="flex items-center justify-between gap-2">
              Opacity
              <input
                type="range"
                min={0}
                max={100}
                value={active.opacity}
                onChange={(e) =>
                  setLayerOpacity(active.id, +e.target.value)
                }
              />
              <span className="w-8 font-mono">{active.opacity}</span>
            </label>
            <label className="flex items-center justify-between gap-2">
              Blend
              <select
                value={active.blendMode}
                onChange={(e) =>
                  setBlendMode(active.id, e.target.value as BlendMode)
                }
                className="rounded border border-line bg-surface px-1 py-0.5"
              >
                {BLENDS.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </label>
            <EffectsEditor
              effects={active.effects}
              onChange={(effects) => setLayerEffects(active.id, effects)}
            />
          </div>
        )}

        <ul className="min-h-0 flex-1 space-y-0.5 overflow-y-auto text-xs">
          {doc?.layers.map((layer, index) => (
            <li
              key={layer.id}
              draggable
              onDragStart={() => setDragFrom(index)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => {
                if (dragFrom != null && dragFrom !== index) {
                  reorderLayers(dragFrom, index);
                }
                setDragFrom(null);
              }}
              className={`flex items-center gap-1 rounded px-1 py-1 ${
                layer.id === doc.activeLayerId
                  ? "bg-brand/15"
                  : "hover:bg-surface"
              }`}
            >
              <button
                type="button"
                className="w-5 text-muted"
                onClick={() =>
                  setLayerVisibility(layer.id, !layer.visible)
                }
                title="Visibility"
              >
                {layer.visible ? "👁" : "–"}
              </button>
              <button
                type="button"
                className="w-5 text-muted"
                onClick={() => setLayerLock(layer.id, !layer.locked)}
                title="Lock"
              >
                {layer.locked ? "🔒" : "○"}
              </button>
              <button
                type="button"
                className="min-w-0 flex-1 truncate text-left"
                onClick={() => setActiveLayer(layer.id)}
              >
                <span className="mr-1 text-2xs uppercase text-muted">
                  {layer.kind}
                </span>
                {layer.name}
              </button>
            </li>
          ))}
        </ul>
      </Panel>
    </div>
  );
}

function Panel({
  title,
  collapsed,
  onToggle,
  children,
  grow,
}: {
  title: string;
  collapsed: boolean;
  onToggle: () => void;
  children: React.ReactNode;
  grow?: boolean;
}) {
  return (
    <div
      className={`flex flex-col border-b border-line ${grow ? "min-h-0 flex-1" : ""}`}
    >
      <button
        type="button"
        onClick={onToggle}
        className="flex h-8 items-center justify-between px-3 text-2xs font-semibold uppercase tracking-[0.12em] text-muted hover:bg-surface"
      >
        {title}
        <span>{collapsed ? "+" : "−"}</span>
      </button>
      {!collapsed && (
        <div className={`p-2 ${grow ? "flex min-h-0 flex-1 flex-col" : ""}`}>
          {children}
        </div>
      )}
    </div>
  );
}

function IconBtn({
  children,
  onClick,
  title,
}: {
  children: React.ReactNode;
  onClick: () => void;
  title: string;
}) {
  return (
    <button
      type="button"
      title={title}
      onClick={onClick}
      className="rounded border border-line bg-surface px-2 py-0.5 text-xs hover:border-brand"
    >
      {children}
    </button>
  );
}

function EffectsEditor({
  effects,
  onChange,
}: {
  effects: LayerEffect;
  onChange: (e: LayerEffect) => void;
}) {
  return (
    <div className="space-y-1">
      <p className="text-2xs font-semibold uppercase tracking-wide text-muted">
        Effects
      </p>
      <label className="flex items-center gap-2">
        <input
          type="checkbox"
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
