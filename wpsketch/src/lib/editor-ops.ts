import { drawLayer, flattenDocument } from "@/engine/canvasRenderer";
import {
  ensureLayerCanvas,
  getLayerCanvas,
  layerToDataUrl,
} from "@/engine/layerCanvas";
import { moversFor } from "@/engine/move/movers";
import { beginPixelMove, canPixelMove, movedSelection, updatePixelMove } from "@/engine/move/pixelMove";
import { downloadBlob, exportDocument } from "@/lib/exportDocument";
import { useEditorStore } from "@/store/useEditorStore";
import type { Layer } from "@/types/editor";

const ed = () => useEditorStore.getState();

function newId(prefix: string) {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
}

function activeLayer() {
  const doc = ed().activeDocument();
  const layer = doc?.layers.find((l) => l.id === doc.activeLayerId) ?? null;
  return { doc, layer };
}

function baseName(name: string) {
  return name.replace(/\.[^.]+$/, "") || "image";
}

/** Photopea's Ctrl+Z: undo when possible, otherwise redo the last step. */
export function undoRedoToggle() {
  const s = ed();
  if (s.historyIndex > 0) void s.undo();
  else void s.redo();
}

export function cut() {
  const s = ed();
  s.copyLayer();
  if (s.activeDocument()?.selection.kind !== "none") s.deleteSelectionPixels();
  else s.deleteLayer();
}

export function clearSelectionOrLayer() {
  const s = ed();
  if (s.activeDocument()?.selection.kind !== "none") s.deleteSelectionPixels();
  else s.deleteLayer();
}

export function strokeSelection(width: number, color: string, position: "inside" | "center" | "outside") {
  const { doc, layer } = activeLayer();
  const b = doc?.selection.bounds;
  if (!doc || !layer || !b || layer.kind !== "raster" || layer.locked) return;
  const canvas = ensureLayerCanvas(layer.id, layer.width, layer.height);
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const inset = position === "inside" ? width / 2 : position === "outside" ? -width / 2 : 0;
  const x = b.x - layer.x + inset;
  const y = b.y - layer.y + inset;
  const w = Math.abs(b.w) - inset * 2;
  const h = Math.abs(b.h) - inset * 2;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  if (doc.selection.kind === "ellipse") {
    ctx.ellipse(x + w / 2, y + h / 2, Math.max(0, w / 2), Math.max(0, h / 2), 0, 0, Math.PI * 2);
  } else {
    ctx.rect(x, y, w, h);
  }
  ctx.stroke();
  ctx.restore();
  ed().bump();
  void ed().pushHistory("Stroke");
}

/** Turns a text / shape layer into pixels (same position, document-sized canvas). */
export function rasterizeActiveLayer() {
  const { doc, layer } = activeLayer();
  if (!doc || !layer || (layer.kind !== "text" && layer.kind !== "shape")) return;
  const id = newId("layer");
  const canvas = ensureLayerCanvas(id, doc.width, doc.height);
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  drawLayer(ctx, { ...layer, visible: true });
  const raster: Layer = {
    ...layer,
    id,
    kind: "raster",
    x: 0,
    y: 0,
    width: doc.width,
    height: doc.height,
    rotation: 0,
    opacity: 100,
    blendMode: "normal",
    effects: {},
    text: undefined,
    shape: undefined,
  };
  ed().updateActiveDocument((d) => ({
    ...d,
    layers: d.layers.map((l) => (l.id === layer.id ? raster : l)),
    activeLayerId: id,
    dirty: true,
  }));
  ed().bump();
  void ed().pushHistory("Rasterize");
}

export function canRasterize() {
  const { layer } = activeLayer();
  return layer?.kind === "text" || layer?.kind === "shape";
}

/** Grows the canvas so every layer fits inside it. */
export function revealAll() {
  const doc = ed().activeDocument();
  if (!doc) return;
  let minX = 0,
    minY = 0,
    maxX = doc.width,
    maxY = doc.height;
  for (const l of doc.layers) {
    if (l.kind === "group") continue;
    minX = Math.min(minX, l.x);
    minY = Math.min(minY, l.y);
    maxX = Math.max(maxX, l.x + l.width);
    maxY = Math.max(maxY, l.y + l.height);
  }
  if (minX === 0 && minY === 0 && maxX === doc.width && maxY === doc.height) return;
  const width = Math.round(maxX - minX);
  const height = Math.round(maxY - minY);
  ed().updateActiveDocument((d) => ({
    ...d,
    width,
    height,
    layers: d.layers.map((l) => ({ ...l, x: l.x - minX, y: l.y - minY })),
    dirty: true,
  }));
  ed().bump();
  void ed().pushHistory("Reveal all");
}

export async function duplicateDocument() {
  const doc = ed().activeDocument();
  if (!doc) return;
  const blob = await exportDocument(doc, "json");
  await ed().openProjectText(await blob.text(), { name: `${baseName(doc.name)} copy` });
}

export function exportLayers() {
  const doc = ed().activeDocument();
  if (!doc) return;
  doc.layers.forEach((layer, i) => {
    if (layer.kind === "group") return;
    let url = layer.kind === "raster" ? layerToDataUrl(layer.id) : null;
    if (!url) {
      const c = document.createElement("canvas");
      c.width = doc.width;
      c.height = doc.height;
      const ctx = c.getContext("2d");
      if (!ctx) return;
      drawLayer(ctx, { ...layer, visible: true });
      url = c.toDataURL("image/png");
    }
    const a = document.createElement("a");
    a.href = url;
    a.download = `${baseName(doc.name)}-${String(i + 1).padStart(2, "0")}-${layer.name.replace(/[^\w-]+/g, "_")}.png`;
    a.click();
  });
}

export async function saveAs(format: "wppsd" | "json") {
  const doc = ed().activeDocument();
  if (!doc) return;
  downloadBlob(await exportDocument(doc, format), `${baseName(doc.name)}.${format}`);
}

export function canShare() {
  return typeof navigator !== "undefined" && typeof navigator.share === "function";
}

export async function shareImage() {
  const doc = ed().activeDocument();
  if (!doc) return;
  const blob = await new Promise<Blob | null>((res) => flattenDocument(doc).toBlob(res, "image/png"));
  if (!blob) return;
  const file = new File([blob], `${baseName(doc.name)}.png`, { type: "image/png" });
  if (canShare() && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: doc.name });
      return;
    } catch {
      return;
    }
  }
  downloadBlob(blob, file.name);
}

export async function copyImageToClipboard() {
  const doc = ed().activeDocument();
  if (!doc || typeof ClipboardItem === "undefined") return;
  const blob = await new Promise<Blob | null>((res) => flattenDocument(doc).toBlob(res, "image/png"));
  if (blob) await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
}

export function printDocument() {
  const doc = ed().activeDocument();
  if (!doc) return;
  const dataUrl = flattenDocument(doc, "#ffffff").toDataURL("image/png");
  const w = window.open("", "_blank", "width=900,height=700");
  if (!w) return;
  const title = doc.name.replace(/[<>&"]/g, "");
  w.document.write(
    `<!doctype html><html><head><title>${title}</title><style>html,body{margin:0;height:100%;display:grid;place-items:center;background:#fff}img{max-width:100%;max-height:100%}</style></head><body><img src="${dataUrl}" alt="${title}" onload="window.focus();window.print();"/></body></html>`,
  );
  w.document.close();
}

/** Puts the picked layers (or just the active one) into a new group (Ctrl+G). */
export function groupActiveLayer() {
  if (activeLayer().layer) ed().groupLayer();
}

export function duplicateInto(docId: string) {
  const s = ed();
  s.copyLayer();
  s.setActiveDocument(docId);
  s.pasteLayer();
}

export function saveSelection() {
  const doc = ed().activeDocument();
  if (doc && doc.selection.kind !== "none") useEditorStore.setState({ lastSelection: doc.selection });
}

export function newFillLayer(kind: "solid" | "gradient" | "pattern") {
  const s = ed();
  const doc = s.activeDocument();
  if (!doc) return;
  s.addRasterLayer(kind === "solid" ? "Color Fill" : kind === "gradient" ? "Gradient Fill" : "Pattern Fill");
  const layer = ed().activeDocument()?.layers.find((l) => l.id === ed().activeDocument()?.activeLayerId);
  if (!layer) return;
  const canvas = getLayerCanvas(layer.id) ?? ensureLayerCanvas(layer.id, layer.width, layer.height);
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  if (kind === "solid") {
    ctx.fillStyle = s.foreground;
  } else if (kind === "gradient") {
    const g = ctx.createLinearGradient(0, 0, canvas.width, 0);
    g.addColorStop(0, s.foreground);
    g.addColorStop(1, s.background);
    ctx.fillStyle = g;
  } else {
    const tile = document.createElement("canvas");
    tile.width = tile.height = 16;
    const t = tile.getContext("2d");
    if (!t) return;
    t.fillStyle = s.background;
    t.fillRect(0, 0, 16, 16);
    t.fillStyle = s.foreground;
    t.fillRect(0, 0, 8, 8);
    t.fillRect(8, 8, 8, 8);
    ctx.fillStyle = ctx.createPattern(tile, "repeat") ?? s.foreground;
  }
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ed().bump();
  void ed().pushHistory("New fill layer");
}

export function openWebsite(path = "") {
  const site = (process.env.NEXT_PUBLIC_WPSEEMOL_URL || "https://www.wpseemol.site").replace(/\/+$/, "");
  window.open(`${site}${path}`, "_blank", "noopener,noreferrer");
}

export function toggleFullscreen() {
  if (!document.fullscreenElement) void document.documentElement.requestFullscreen();
  else void document.exitFullscreen();
}

let nudgeTimer: ReturnType<typeof setTimeout> | undefined;

/** Arrow keys with the Move tool: shifts the selected pixels, or else the picked layers, by whole pixels. */
export function nudge(dx: number, dy: number) {
  const s = ed();
  const doc = s.activeDocument();
  if (!doc) return;
  const active = doc.layers.find((l) => l.id === doc.activeLayerId);

  if (doc.selection.kind !== "none" && doc.selection.bounds && canPixelMove(active)) {
    const pm = beginPixelMove(active, doc.selection, doc);
    if (!pm) return;
    updatePixelMove(pm, dx, dy, false);
    s.updateActiveDocument((d) => ({ ...d, selection: movedSelection(doc.selection, dx, dy, doc) }));
    s.bump();
  } else {
    const movers = moversFor(doc);
    if (movers.length === 0) return;
    s.updateLayers(Object.fromEntries(movers.map((m) => [m.id, { x: Math.round(m.x) + dx, y: Math.round(m.y) + dy }])));
  }
  // Holding a key fires many nudges: one history step once it settles.
  clearTimeout(nudgeTimer);
  nudgeTimer = setTimeout(() => void ed().pushHistory("Nudge"), 400);
}
