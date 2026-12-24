import type { EditorDocument, Layer } from "@/types/editor";

/**
 * Layers are a flat top-to-bottom list; a group's children (and their children)
 * always sit directly below it. These helpers keep that invariant.
 */

export type DropPosition = "above" | "below" | "inside";

function byId(layers: Layer[]) {
  return new Map(layers.map((l) => [l.id, l]));
}

/** Parent group of a layer, or null when the parent is missing / not a group. */
function parentOf(map: Map<string, Layer>, layer: Layer): Layer | null {
  if (!layer.parentId) return null;
  const parent = map.get(layer.parentId);
  return parent && parent.kind === "group" ? parent : null;
}

function ancestors(map: Map<string, Layer>, layer: Layer): Layer[] {
  const out: Layer[] = [];
  let cur = parentOf(map, layer);
  while (cur && out.length < 64 && !out.includes(cur)) {
    out.push(cur);
    cur = parentOf(map, cur);
  }
  return out;
}

export function isDescendant(layers: Layer[], id: string, ancestorId: string): boolean {
  const map = byId(layers);
  const layer = map.get(id);
  return !!layer && ancestors(map, layer).some((a) => a.id === ancestorId);
}

/** Index just past the last descendant of `layers[idx]`. */
export function blockEnd(layers: Layer[], idx: number): number {
  const head = layers[idx];
  if (!head || head.kind !== "group") return idx + 1;
  let end = idx + 1;
  while (end < layers.length && isDescendant(layers, layers[end].id, head.id)) end++;
  return end;
}

/** Ids of a layer and everything inside it. */
export function blockIds(layers: Layer[], id: string): string[] {
  const idx = layers.findIndex((l) => l.id === id);
  if (idx < 0) return [];
  return layers.slice(idx, blockEnd(layers, idx)).map((l) => l.id);
}

/** Rows for the Layers panel: depth for indenting, children of collapsed groups left out. */
export function visibleRows(layers: Layer[]): { layer: Layer; depth: number }[] {
  const map = byId(layers);
  const rows: { layer: Layer; depth: number }[] = [];
  for (const layer of layers) {
    const chain = ancestors(map, layer);
    if (chain.some((a) => a.collapsed)) continue;
    rows.push({ layer, depth: chain.length });
  }
  return rows;
}

/** Bottom-to-top drawable layers, hidden by their own or a group's eye, with group opacity applied. */
export function renderStack(doc: EditorDocument, includeHidden = false): Layer[] {
  const map = byId(doc.layers);
  const out: Layer[] = [];
  for (let i = doc.layers.length - 1; i >= 0; i--) {
    const layer = doc.layers[i];
    if (layer.kind === "group") continue;
    const chain = ancestors(map, layer);
    if (!includeHidden && (!layer.visible || chain.some((a) => !a.visible))) continue;
    const factor = chain.reduce((f, a) => f * (a.opacity / 100), 1);
    out.push(factor === 1 ? layer : { ...layer, opacity: layer.opacity * factor });
  }
  return out;
}

/** Shown on canvas: its own eye and every parent group's eye are on. */
export function isLayerShown(layers: Layer[], layer: Layer): boolean {
  return layer.visible && ancestors(byId(layers), layer).every((a) => a.visible);
}

/** Locked itself or inside a locked group. */
export function isLayerLocked(layers: Layer[], layer: Layer): boolean {
  return layer.locked || ancestors(byId(layers), layer).some((a) => a.locked);
}

/** Moves a layer (with its children when it is a group) next to or into `targetId`. */
export function moveBlock(layers: Layer[], id: string, targetId: string, pos: DropPosition): Layer[] | null {
  if (id === targetId) return null;
  const from = layers.findIndex((l) => l.id === id);
  if (from < 0 || isDescendant(layers, targetId, id)) return null;
  const end = blockEnd(layers, from);
  const block = layers.slice(from, end);
  const rest = [...layers.slice(0, from), ...layers.slice(end)];
  const t = rest.findIndex((l) => l.id === targetId);
  if (t < 0) return null;
  const target = rest[t];
  if (pos === "inside" && target.kind !== "group") return null;

  let insertAt: number;
  let parentId: string | null;
  if (pos === "above") {
    insertAt = t;
    parentId = target.parentId;
  } else if (pos === "inside") {
    insertAt = t + 1;
    parentId = target.id;
    rest[t] = { ...target, collapsed: false };
  } else {
    insertAt = blockEnd(rest, t);
    parentId = target.parentId;
  }
  block[0] = { ...block[0], parentId };
  rest.splice(insertAt, 0, ...block);
  return rest;
}

/** Ctrl / Shift-picked layers, always including the active one; stale picks drop out. */
export function selectedLayerIds(doc: EditorDocument): string[] {
  const active = doc.activeLayerId;
  if (!active) return [];
  const picked = (doc.selectedLayerIds ?? []).filter((id) => doc.layers.some((l) => l.id === id));
  return picked.includes(active) ? picked : [active];
}

/** Top-to-bottom ids with anything already inside another picked group left out. */
export function topLevelIds(layers: Layer[], ids: string[]): string[] {
  const set = new Set(ids);
  return layers
    .filter((l) => set.has(l.id) && !ids.some((other) => other !== l.id && isDescendant(layers, l.id, other)))
    .map((l) => l.id);
}

/** Moves several layers (keeping their order) next to or into `targetId`. */
export function moveBlocks(layers: Layer[], ids: string[], targetId: string, pos: DropPosition): Layer[] | null {
  const order = topLevelIds(layers, ids);
  if (order.length === 0 || order.some((id) => id === targetId || isDescendant(layers, targetId, id))) return null;
  let cur = moveBlock(layers, order[0], targetId, pos);
  for (let i = 1; cur && i < order.length; i++) cur = moveBlock(cur, order[i], order[i - 1], "below");
  return cur;
}

/** Ids from `fromId` to `toId` in list order (Shift-click range). */
export function rangeIds(layers: Layer[], fromId: string, toId: string): string[] {
  const a = layers.findIndex((l) => l.id === fromId);
  const b = layers.findIndex((l) => l.id === toId);
  if (a < 0 || b < 0) return [toId];
  return layers.slice(Math.min(a, b), Math.max(a, b) + 1).map((l) => l.id);
}

/** Inserts a new layer above the active one, or at the top of the active group. */
export function insertAboveActive(layers: Layer[], activeId: string | null, layer: Layer): Layer[] {
  const idx = activeId ? layers.findIndex((l) => l.id === activeId) : -1;
  if (idx < 0) return [{ ...layer, parentId: null }, ...layers];
  const active = layers[idx];
  const next = [...layers];
  if (active.kind === "group" && layer.kind !== "group") {
    next[idx] = { ...active, collapsed: false };
    next.splice(idx + 1, 0, { ...layer, parentId: active.id });
  } else {
    next.splice(idx, 0, { ...layer, parentId: active.parentId });
  }
  return next;
}

/** Same-parent neighbours of a layer, top to bottom. */
export function siblings(layers: Layer[], layer: Layer): Layer[] {
  const map = byId(layers);
  const parent = parentOf(map, layer)?.id ?? null;
  return layers.filter((l) => (parentOf(map, l)?.id ?? null) === parent);
}
