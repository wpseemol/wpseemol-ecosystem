import type { EditorDocument } from "@/types/editor";
import { blockIds, isLayerLocked, isLayerShown, selectedLayerIds, topLevelIds } from "../layerTree";
import { layerBox } from "./contentBounds";
import { layerCenter, rotatedBounds, unionRects, type Rect } from "./geometry";

export type Mover = { id: string; x: number; y: number };

/** Layers a drag or nudge shifts: every picked layer, plus everything inside picked folders (hidden ones stay put). */
export function moversFor(doc: EditorDocument): Mover[] {
  const ids = new Set(topLevelIds(doc.layers, selectedLayerIds(doc)).flatMap((id) => blockIds(doc.layers, id)));
  return doc.layers
    .filter((l) => ids.has(l.id) && l.kind !== "group" && isLayerShown(doc.layers, l) && !isLayerLocked(doc.layers, l))
    .map((l) => ({ id: l.id, x: l.x, y: l.y }));
}

/** Screen-aligned box around the visible pixels of the movers. */
export function moversBounds(doc: EditorDocument, movers: Mover[]): Rect | null {
  const rects: Rect[] = [];
  for (const m of movers) {
    const layer = doc.layers.find((l) => l.id === m.id);
    const box = layer && layerBox(layer);
    if (layer && box) rects.push(rotatedBounds(box, layerCenter(layer), layer.rotation));
  }
  return unionRects(rects);
}
