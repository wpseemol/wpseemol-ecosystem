import type { EditorDocument, ViewSettings } from "@/types/editor";
import { isLayerShown } from "../layerTree";
import { layerBox } from "./contentBounds";
import { layerCenter, rotatedBounds, type Rect } from "./geometry";

type Target = { pos: number; smart?: boolean };
type Guide = { x?: number; y?: number };

const GRID_STEP = 16;

function snapAxis(start: number, size: number, targets: Target[], tol: number, grid: boolean) {
  let best = tol + 1;
  let delta = 0;
  let line: number | undefined;
  for (const anchor of [0, size / 2, size]) {
    const cur = start + anchor;
    const all = grid ? [...targets, { pos: Math.round(cur / GRID_STEP) * GRID_STEP }] : targets;
    for (const t of all) {
      const d = Math.abs(cur - t.pos);
      if (d <= tol && d < best) {
        best = d;
        delta = t.pos - cur;
        line = t.smart ? t.pos : undefined;
      }
    }
  }
  return { delta, line };
}

/**
 * How far to nudge a dragged box (left / middle / right and top / middle / bottom) so it sits on
 * the document edges, guides, slices, grid or another layer's pixels. Returns smart-guide lines too.
 */
export function snapBounds(
  doc: EditorDocument,
  view: ViewSettings,
  exclude: Set<string>,
  bounds: Rect,
  zoom: number,
): { dx: number; dy: number; guides: Guide[] } {
  const xs: Target[] = [];
  const ys: Target[] = [];
  const on = view.snapTo;

  if (on.docBounds) {
    xs.push({ pos: 0, smart: true }, { pos: doc.width / 2, smart: true }, { pos: doc.width, smart: true });
    ys.push({ pos: 0, smart: true }, { pos: doc.height / 2, smart: true }, { pos: doc.height, smart: true });
  }
  if (on.guides) {
    for (const g of doc.guides ?? []) (g.axis === "x" ? xs : ys).push({ pos: g.pos });
  }
  if (on.layers) {
    for (const other of doc.layers) {
      if (exclude.has(other.id) || other.kind === "group" || !isLayerShown(doc.layers, other)) continue;
      const box = layerBox(other);
      if (!box) continue;
      const r = rotatedBounds(box, layerCenter(other), other.rotation);
      xs.push({ pos: r.x, smart: true }, { pos: r.x + r.w / 2, smart: true }, { pos: r.x + r.w, smart: true });
      ys.push({ pos: r.y, smart: true }, { pos: r.y + r.h / 2, smart: true }, { pos: r.y + r.h, smart: true });
    }
  }
  if (on.slices) {
    for (const s of doc.slices ?? []) {
      xs.push({ pos: s.x }, { pos: s.x + s.w });
      ys.push({ pos: s.y }, { pos: s.y + s.h });
    }
  }

  const tol = 6 / zoom;
  const sx = snapAxis(bounds.x, bounds.w, xs, tol, on.grid);
  const sy = snapAxis(bounds.y, bounds.h, ys, tol, on.grid);
  const guides: Guide[] = [];
  if (sx.line != null) guides.push({ x: sx.line });
  if (sy.line != null) guides.push({ y: sy.line });
  return { dx: sx.delta, dy: sy.delta, guides };
}
