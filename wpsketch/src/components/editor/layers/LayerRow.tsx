"use client";

import { useRef, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import type { DropPosition } from "@/engine/layerTree";
import { useEditorStore } from "@/store/useEditorStore";
import type { EditorDocument, Layer } from "@/types/editor";
import { Icon } from "../icons";
import { LayerThumb } from "./LayerThumb";

const INDENT = 14;
const LONG_PRESS_MS = 450;

const DROP_STYLE: Record<DropPosition, CSSProperties> = {
  above: { boxShadow: "inset 0 2px 0 var(--color-brand-500)" },
  below: { boxShadow: "inset 0 -2px 0 var(--color-brand-500)" },
  inside: { boxShadow: "inset 0 0 0 1px var(--color-brand-500)", background: "color-mix(in srgb, var(--color-brand-500) 22%, transparent)" },
};

export function LayerRow({
  doc,
  layer,
  depth,
  touch,
  selected,
  dragging,
  drop,
  onPointerDown,
}: {
  doc: EditorDocument;
  layer: Layer;
  depth: number;
  touch?: boolean;
  selected: boolean;
  dragging: boolean;
  drop: DropPosition | null;
  onPointerDown: (e: ReactPointerEvent, fromGrip?: boolean) => void;
}) {
  const isGroup = layer.kind === "group";
  const s = useEditorStore.getState;
  const press = useRef<{ timer: number; x: number; y: number; fired: boolean } | null>(null);

  const cancelPress = () => {
    if (press.current) window.clearTimeout(press.current.timer);
  };

  /** Touch: long-press adds / removes the row from the selection (no Ctrl / Shift on phones). */
  const onTouchDown = (e: ReactPointerEvent) => {
    if (e.pointerType === "mouse") return;
    cancelPress();
    const timer = window.setTimeout(() => {
      if (press.current) press.current.fired = true;
      s().selectLayer(layer.id, "toggle");
      navigator.vibrate?.(15);
    }, LONG_PRESS_MS);
    press.current = { timer, x: e.clientX, y: e.clientY, fired: false };
  };

  return (
    <li
      data-layer-id={layer.id}
      onPointerDown={(e) => {
        onTouchDown(e);
        onPointerDown(e);
      }}
      onPointerMove={(e) => {
        const p = press.current;
        if (p && Math.hypot(e.clientX - p.x, e.clientY - p.y) > 8) cancelPress();
      }}
      onPointerUp={cancelPress}
      onPointerCancel={cancelPress}
      onContextMenu={(e) => touch && e.preventDefault()}
      style={drop ? DROP_STYLE[drop] : undefined}
      className={`flex ${touch ? "h-12" : "h-7.25"} items-center border-b border-line ${
        selected ? "bg-pp-sel" : "hover:bg-pp-raise/40"
      } ${dragging ? "opacity-40" : ""}`}
    >
      <button
        type="button"
        className="grid h-full w-7 shrink-0 place-items-center"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={() => s().setLayerVisibility(layer.id, !layer.visible)}
        title={layer.visible ? "Hide layer" : "Show layer"}
        aria-label={layer.visible ? "Hide layer" : "Show layer"}
      >
        {layer.visible && <Icon name="eye" size={16} />}
      </button>
      <span className="shrink-0" style={{ width: depth * INDENT }} />
      {isGroup ? (
        <button
          type="button"
          className="grid h-full w-4 shrink-0 place-items-center text-pp-dim hover:text-pp-text"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={() => s().toggleGroupCollapsed(layer.id)}
          title={layer.collapsed ? "Expand group" : "Collapse group"}
          aria-label={layer.collapsed ? "Expand group" : "Collapse group"}
          aria-expanded={!layer.collapsed}
        >
          <Icon name="chevronDown" size={12} className={layer.collapsed ? "-rotate-90" : ""} />
        </button>
      ) : (
        depth > 0 && <span className="w-4 shrink-0" />
      )}
      <button
        type="button"
        className="flex h-full min-w-0 flex-1 items-center text-left"
        onClick={(e) => {
          if (press.current?.fired) {
            press.current = null;
            return;
          }
          s().selectLayer(layer.id, e.shiftKey ? "range" : e.ctrlKey || e.metaKey ? "toggle" : "single");
        }}
        onDoubleClick={() => {
          s().setActiveLayer(layer.id);
          s().setActiveDialog({ kind: "renameLayer" });
        }}
      >
        <span className={`grid h-full w-10 shrink-0 place-items-center ${layer.id === doc.activeLayerId ? "bg-black/25" : ""}`}>
          <LayerThumb doc={doc} layer={layer} />
        </span>
        <span className="truncate px-1.75">{layer.name}</span>
      </button>
      {layer.locked && (
        <button
          type="button"
          className="grid h-full w-5 shrink-0 place-items-center text-pp-dim hover:text-pp-text"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={() => s().setLayerLock(layer.id, false)}
          title="Unlock"
          aria-label="Unlock layer"
        >
          <Icon name="lock" size={12} />
        </button>
      )}
      {touch && (
        <span
          className="grid h-full w-10 shrink-0 touch-none place-items-center text-pp-dim"
          onPointerDown={(e) => {
            e.stopPropagation();
            onPointerDown(e, true);
          }}
          aria-label="Drag to move layer"
          role="presentation"
        >
          <Icon name="grip" size={18} />
        </span>
      )}
    </li>
  );
}
