"use client";

import { useRef } from "react";
import { isDescendant, visibleRows } from "@/engine/layerTree";
import type { EditorDocument } from "@/types/editor";
import { LayerRow } from "./LayerRow";
import { useLayerDrag } from "./useLayerDrag";

/** Layer tree: indented groups that collapse, drag to reorder or drop onto a folder to put a layer inside. */
export function LayerList({ doc, touch }: { doc: EditorDocument; touch?: boolean }) {
  const listRef = useRef<HTMLUListElement>(null);
  const { dragId, target, startDrag, onClickCapture } = useLayerDrag(doc.layers, listRef);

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
          dragging={dragId != null && (dragId === layer.id || isDescendant(doc.layers, layer.id, dragId))}
          drop={target?.id === layer.id ? target.pos : null}
          onPointerDown={(e, fromGrip) => startDrag(layer.id, e, fromGrip)}
        />
      ))}
    </ul>
  );
}

