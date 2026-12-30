import { bakeScale } from "@/engine/move/bakeScale";
import { freezeBounds, layerBox } from "@/engine/move/contentBounds";
import { layerCenter, rotatePt, type Pt, type Rect } from "@/engine/move/geometry";
import { pickLayerAt, topGroupOf } from "@/engine/move/hitTest";
import { moversBounds, moversFor, type Mover } from "@/engine/move/movers";
import {
  beginPixelMove,
  canPixelMove,
  movedSelection,
  updatePixelMove,
  type PixelMove,
} from "@/engine/move/pixelMove";
import { pointInSelection } from "@/engine/selectionMask";
import { snapBounds } from "@/engine/move/snap";
import {
  angleAround,
  handleCursor,
  hitHandle,
  resizeLayer,
  rotateLayerAround,
  type Handle,
} from "@/engine/move/transformBox";
import { isLayerLocked, selectedLayerIds, topLevelIds } from "@/engine/layerTree";
import { useEditorStore } from "@/store/useEditorStore";
import type { Layer } from "@/types/editor";

type Pointer = { shiftKey: boolean; altKey: boolean; ctrlKey: boolean; metaKey: boolean; pointerType: string };
type Guide = { x?: number; y?: number };

type Session =
  | { kind: "layers"; start: Pt; movers: Mover[]; bounds: Rect | null; dx: number; dy: number }
  | { kind: "handle"; handle: Handle; origin: Layer; box: Rect; startAngle: number; changed: boolean }
  | { kind: "pixels"; pm: PixelMove; start: Pt; dx: number; dy: number; copy: boolean };

export type MoveDeps = { paint: () => void; setGuides: (guides: Guide[]) => void };

const store = () => useEditorStore.getState();

/** Shift: lock the movement to the nearest 45° line (projects the drag onto it). */
function constrain(dx: number, dy: number): Pt {
  const step = Math.PI / 4;
  const a = Math.round(Math.atan2(dy, dx) / step) * step;
  const p = dx * Math.cos(a) + dy * Math.sin(a);
  return { x: p * Math.cos(a), y: p * Math.sin(a) };
}

/**
 * Photoshop's Move tool, one drag at a time:
 *  - a transform handle  -> scale / rotate the layer
 *  - inside a selection  -> move (Alt: copy) the selected pixels
 *  - otherwise           -> move the layer(s); Auto-Select picks by visible pixel, Alt duplicates,
 *                           Shift locks to 45° (or adds to the selection), Ctrl flips Auto-Select.
 * Positions always land on whole pixels.
 */
export class MoveController {
  deps: MoveDeps;
  private session: Session | null = null;

  constructor(deps: MoveDeps) {
    this.deps = deps;
  }

  get active() {
    return this.session !== null;
  }

  setDeps(deps: MoveDeps) {
    this.deps = deps;
  }

  private handlesOn() {
    const s = store();
    return s.toolOptions.showTransform && (!s.view.extras || s.view.show.targetPath);
  }

  /** Moves the current selection without Auto-Select. Used when the Shape tool starts inside a shape. */
  beginSelected(pt: Pt): boolean {
    const doc = store().activeDocument();
    if (!doc) return false;
    const movers = moversFor(doc);
    if (movers.length === 0) return false;
    freezeBounds(true);
    this.session = { kind: "layers", start: pt, movers, bounds: moversBounds(doc, movers), dx: 0, dy: 0 };
    return true;
  }

  /** Starts a drag. False when the click landed on nothing movable. */
  begin(e: Pointer, pt: Pt): boolean {
    const s = store();
    const doc = s.activeDocument();
    if (!doc) return false;
    const { zoom } = s.viewport;
    const opts = s.toolOptions;
    const active = doc.layers.find((l) => l.id === doc.activeLayerId) ?? null;

    if (this.handlesOn() && active && active.kind !== "group" && !isLayerLocked(doc.layers, active)) {
      const handle = hitHandle(active, pt, zoom, e.pointerType !== "mouse");
      if (handle) return this.beginHandle(active, handle, pt);
    }

    if (
      active &&
      doc.selection.kind !== "none" &&
      doc.selection.bounds &&
      canPixelMove(active) &&
      pointInSelection(doc, doc.selection, pt)
    ) {
      const pm = beginPixelMove(active, doc.selection, doc);
      if (pm) {
        freezeBounds(true);
        this.session = { kind: "pixels", pm, start: pt, dx: 0, dy: 0, copy: e.altKey };
        return true;
      }
    }

    if (opts.autoSelect !== (e.ctrlKey || e.metaKey)) {
      const hit = pickLayerAt(doc, pt);
      if (!hit) return false;
      const id = (opts.autoSelectMode === "group" ? topGroupOf(doc.layers, hit) : null)?.id ?? hit.id;
      if (e.shiftKey) {
        s.selectLayer(id, "toggle");
        const now = s.activeDocument();
        if (!now || !selectedLayerIds(now).includes(id)) return false;
      } else if (!selectedLayerIds(doc).includes(id)) {
        s.setActiveLayer(id);
      }
    }

    if (e.altKey) this.duplicateSelection();
    const fresh = s.activeDocument();
    if (!fresh) return false;
    const movers = moversFor(fresh);
    if (movers.length === 0) return false;
    freezeBounds(true);
    this.session = { kind: "layers", start: pt, movers, bounds: moversBounds(fresh, movers), dx: 0, dy: 0 };
    return true;
  }

  private beginHandle(layer: Layer, handle: Handle, pt: Pt): boolean {
    freezeBounds(true);
    const box = layerBox(layer);
    if (!box) {
      freezeBounds(false);
      return false;
    }
    const mid = rotatePt({ x: box.x + box.w / 2, y: box.y + box.h / 2 }, layerCenter(layer), layer.rotation);
    this.session = { kind: "handle", handle, origin: { ...layer }, box, startAngle: angleAround(mid, pt), changed: false };
    return true;
  }

  /** Alt-drag: leave a copy behind and drag the originals' copies. */
  private duplicateSelection() {
    const s = store();
    const doc = s.activeDocument();
    if (!doc) return;
    const copies: string[] = [];
    for (const id of topLevelIds(doc.layers, selectedLayerIds(doc))) {
      s.duplicateLayer(id);
      const next = s.activeDocument()?.activeLayerId;
      if (next) copies.push(next);
    }
    if (copies.length) s.updateActiveDocument((d) => ({ ...d, activeLayerId: copies[0], selectedLayerIds: copies }));
  }

  drag(e: Pointer, pt: Pt) {
    const ss = this.session;
    if (!ss) return;
    const s = store();

    if (ss.kind === "layers") {
      const doc = s.activeDocument();
      if (!doc) return;
      let { x: dx, y: dy } = e.shiftKey ? constrain(pt.x - ss.start.x, pt.y - ss.start.y) : { x: pt.x - ss.start.x, y: pt.y - ss.start.y };
      let guides: Guide[] = [];
      if (s.view.snap && !e.ctrlKey && !e.metaKey && ss.bounds) {
        const snap = snapBounds(
          doc,
          s.view,
          new Set(ss.movers.map((m) => m.id)),
          { ...ss.bounds, x: ss.bounds.x + dx, y: ss.bounds.y + dy },
          s.viewport.zoom,
        );
        dx += snap.dx;
        dy += snap.dy;
        guides = snap.guides;
      }
      dx = Math.round(dx);
      dy = Math.round(dy);
      ss.dx = dx;
      ss.dy = dy;
      s.updateLayers(Object.fromEntries(ss.movers.map((m) => [m.id, { x: Math.round(m.x + dx), y: Math.round(m.y + dy) }])));
      this.deps.setGuides(guides);
      return;
    }

    if (ss.kind === "handle") {
      const o = ss.origin;
      const patch =
        ss.handle === "rotate"
          ? rotateLayerAround(o, ss.box, ss.startAngle, pt, e.shiftKey)
          : resizeLayer(o, ss.box, ss.handle, rotatePt(pt, layerCenter(o), -o.rotation), {
              keepRatio: e.shiftKey,
              fromCenter: e.altKey,
            });
      s.updateLayer(o.id, patch);
      ss.changed = true;
      return;
    }

    const raw = { x: pt.x - ss.start.x, y: pt.y - ss.start.y };
    const d = e.shiftKey ? constrain(raw.x, raw.y) : raw;
    ss.dx = Math.round(d.x);
    ss.dy = Math.round(d.y);
    updatePixelMove(ss.pm, ss.dx, ss.dy, ss.copy);
    const moved = movedSelection(ss.pm.sel, ss.dx, ss.dy, s.activeDocument());
    s.updateActiveDocument((doc) => ({ ...doc, selection: moved }));
    this.deps.paint();
  }

  end() {
    const ss = this.session;
    this.session = null;
    if (!ss) return;
    const s = store();
    freezeBounds(false, s.renderTick);
    this.deps.setGuides([]);

    if (ss.kind === "layers") {
      if (ss.dx || ss.dy) void s.pushHistory(ss.movers.length > 1 ? "Move layers" : "Move layer");
      return;
    }

    if (ss.kind === "handle") {
      if (!ss.changed) return;
      const layer = s.activeDocument()?.layers.find((l) => l.id === ss.origin.id);
      if (layer && ss.handle !== "rotate") bakeScale(layer);
      s.bump();
      void s.pushHistory(ss.handle === "rotate" ? "Rotate layer" : "Scale layer");
      return;
    }

    if (ss.dx || ss.dy) {
      s.setSelection(movedSelection(ss.pm.sel, ss.dx, ss.dy, s.activeDocument()));
      s.bump();
      void s.pushHistory(ss.copy ? "Copy selection" : "Move selection");
    }
  }

  /** CSS cursor for the pointer position while hovering with the Move tool. */
  cursorAt(e: Pointer, pt: Pt): string {
    const s = store();
    const doc = s.activeDocument();
    if (!doc) return "default";
    const opts = s.toolOptions;
    const active = doc.layers.find((l) => l.id === doc.activeLayerId) ?? null;

    if (this.handlesOn() && active && active.kind !== "group" && !isLayerLocked(doc.layers, active)) {
      const handle = hitHandle(active, pt, s.viewport.zoom, e.pointerType !== "mouse");
      if (handle) return handleCursor(handle, active.rotation);
    }
    if (active && doc.selection.bounds && canPixelMove(active) && pointInSelection(doc, doc.selection, pt)) return "move";
    if (opts.autoSelect !== (e.ctrlKey || e.metaKey)) return pickLayerAt(doc, pt) ? "move" : "default";
    return active && !isLayerLocked(doc.layers, active) ? "move" : "default";
  }
}
