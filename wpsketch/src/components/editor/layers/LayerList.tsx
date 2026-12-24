"use client";

import { useRef } from "react";
import { isDescendant, selectedLayerIds, visibleRows } from "@/engine/layerTree";
import type { EditorDocument } from "@/types/editor";
import { LayerRow } from "./LayerRow";
import { useLayerDrag } from "./useLayerDrag";

/** Layer tree: indented groups that collapse, drag to reorder or drop onto a folder to put a layer inside. */
export function LayerList({ doc, touch }: { doc: EditorDocument; touch?: boolean }) {
  const listRef = useRef<HTMLUListElement>(null);
  const picked = selectedLayerIds(doc);
  const { dragId, target, startDrag, onClickCapture } = useLayerDrag(doc.layers, picked, listRef);
  const moving = dragId ? (picked.includes(dragId) ? picked : [dragId]) : [];

  return (
    <ul
      ref={listRef}
      onClickCapture={onClickCapture}
      className={`min-h-0 flex-1 overflow-y-auto scrollbar-none select-none ${dragId ? "cursor-grabbing" : ""}`}
    >
      {visibleRows(doc.layers).map(({ layer, depth }) => (
        <LayerRow
          key={layer.id}
          doc={doc}
          layer={layer}
          depth={depth}
          touch={touch}
          selected={picked.includes(layer.id)}
          dragging={moving.some((m) => m === layer.id || isDescendant(doc.layers, layer.id, m))}
          drop={target?.id === layer.id ? target.pos : null}
          onPointerDown={(e, fromGrip) => startDrag(layer.id, e, fromGrip)}
        />
      ))}
    </ul>
  );
}

