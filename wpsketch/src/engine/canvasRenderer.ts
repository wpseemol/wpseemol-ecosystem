import type {
  BlendMode,
  EditorDocument,
  Layer,
  SelectionState,
  ViewportState,
} from "@/types/editor";
import { getLayerCanvas } from "./layerCanvas";

const BLEND_MAP: Record<BlendMode, GlobalCompositeOperation> = {
  normal: "source-over",
  multiply: "multiply",
  screen: "screen",
  overlay: "overlay",
  darken: "darken",
  lighten: "lighten",
};

/** Photoshop-style transparency grid: fixed-size screen squares (white / light grey). */
const CHECK_CELL = 8; // CSS px per square, independent of zoom
let checkTile: { dpr: number; pattern: CanvasPattern } | null = null;

function checkerPattern(ctx: CanvasRenderingContext2D, dpr: number): CanvasPattern | null {
  if (checkTile && checkTile.dpr === dpr) return checkTile.pattern;
  const cell = Math.max(1, Math.round(CHECK_CELL * dpr));
  const tile = document.createElement("canvas");
  tile.width = tile.height = cell * 2;
  const t = tile.getContext("2d");
  if (!t) return null;
  t.fillStyle = "#ffffff";
  t.fillRect(0, 0, cell * 2, cell * 2);
  t.fillStyle = "#cccccc";
  t.fillRect(cell, 0, cell, cell);
  t.fillRect(0, cell, cell, cell);
  const pattern = ctx.createPattern(tile, "repeat");
  if (!pattern) return null;
  checkTile = { dpr, pattern };
  return pattern;
}

/** Fill the document rectangle (current transform) with the grid, in screen space. */
function drawCheckerboard(ctx: CanvasRenderingContext2D, w: number, h: number, dpr: number) {
  const m = ctx.getTransform();
  const pattern = checkerPattern(ctx, dpr);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (pattern) {
    // anchor the grid to the canvas corner so it doesn't swim while panning
    pattern.setTransform(new DOMMatrix().translate(Math.round(m.e), Math.round(m.f)));
    ctx.fillStyle = pattern;
  } else {
    ctx.fillStyle = "#ffffff";
  }
  ctx.fillRect(m.e, m.f, w * m.a, h * m.d);
  ctx.restore();
}

function drawTextLayer(ctx: CanvasRenderingContext2D, layer: Layer) {
  if (!layer.text) return;
  const t = layer.text;
  ctx.save();
  ctx.translate(layer.x + layer.width / 2, layer.y + layer.height / 2);
  ctx.rotate((layer.rotation * Math.PI) / 180);
  ctx.translate(-layer.width / 2, -layer.height / 2);
  ctx.globalAlpha = layer.opacity / 100;
  const weight = t.bold ? "700" : "400";
  const style = t.italic ? "italic" : "normal";
  ctx.font = `${style} ${weight} ${t.fontSize}px ${t.fontFamily}`;
  ctx.fillStyle = t.color;
  ctx.textAlign = t.align;
  ctx.textBaseline = "top";
  const tx =
    t.align === "center" ? layer.width / 2 : t.align === "right" ? layer.width : 0;
  const lines = t.content.split("\n");
  lines.forEach((line, i) => {
    ctx.fillText(line, tx, i * t.fontSize * 1.25);
  });
  ctx.restore();
}

function drawShapeLayer(ctx: CanvasRenderingContext2D, layer: Layer) {
  if (!layer.shape) return;
  const s = layer.shape;
  ctx.save();
  ctx.translate(layer.x + layer.width / 2, layer.y + layer.height / 2);
  ctx.rotate((layer.rotation * Math.PI) / 180);
  ctx.translate(-layer.width / 2, -layer.height / 2);
  ctx.globalAlpha = layer.opacity / 100;
  ctx.fillStyle = s.fill;
  ctx.strokeStyle = s.stroke;
  ctx.lineWidth = s.strokeWidth;

  const w = layer.width;
  const h = layer.height;

  ctx.beginPath();
  switch (s.shape) {
    case "rect": {
      const r = Math.min(s.cornerRadius, w / 2, h / 2);
      if (r <= 0) ctx.rect(0, 0, w, h);
      else {
        ctx.moveTo(r, 0);
        ctx.arcTo(w, 0, w, h, r);
        ctx.arcTo(w, h, 0, h, r);
        ctx.arcTo(0, h, 0, 0, r);
        ctx.arcTo(0, 0, w, 0, r);
        ctx.closePath();
      }
      break;
    }
    case "ellipse":
      ctx.ellipse(w / 2, h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
      break;
    case "line":
      ctx.moveTo(0, h / 2);
      ctx.lineTo(w, h / 2);
      break;
    case "star": {
      const spikes = s.points ?? 5;
      const cx = w / 2;
      const cy = h / 2;
      const outer = Math.min(w, h) / 2;
      const inner = outer * 0.45;
      for (let i = 0; i < spikes * 2; i++) {
        const radius = i % 2 === 0 ? outer : inner;
        const angle = (Math.PI / spikes) * i - Math.PI / 2;
        const px = cx + Math.cos(angle) * radius;
        const py = cy + Math.sin(angle) * radius;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      break;
    }
    case "polygon": {
      const sides = s.points ?? 6;
      const cx = w / 2;
      const cy = h / 2;
      const r = Math.min(w, h) / 2;
      for (let i = 0; i < sides; i++) {
        const angle = ((Math.PI * 2) / sides) * i - Math.PI / 2;
        const px = cx + Math.cos(angle) * r;
        const py = cy + Math.sin(angle) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      break;
    }
  }

  if (s.shape !== "line") ctx.fill();
  if (s.strokeWidth > 0) ctx.stroke();
  ctx.restore();
}

function applyLayerEffects(
  ctx: CanvasRenderingContext2D,
  layer: Layer,
  draw: () => void,
) {
  const fx = layer.effects;
  if (fx.dropShadow?.enabled) {
    ctx.save();
    ctx.shadowColor = fx.dropShadow.color;
    ctx.shadowBlur = fx.dropShadow.blur;
    ctx.shadowOffsetX = fx.dropShadow.offsetX;
    ctx.shadowOffsetY = fx.dropShadow.offsetY;
    ctx.globalAlpha = (layer.opacity / 100) * (fx.dropShadow.opacity / 100);
    draw();
    ctx.restore();
  }
  if (fx.outerGlow?.enabled) {
    ctx.save();
    ctx.shadowColor = fx.outerGlow.color;
    ctx.shadowBlur = fx.outerGlow.blur;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 0;
    ctx.globalAlpha = (layer.opacity / 100) * (fx.outerGlow.opacity / 100);
    draw();
    ctx.restore();
  }
  draw();
  if (fx.stroke?.enabled) {
    ctx.save();
    ctx.strokeStyle = fx.stroke.color;
    ctx.lineWidth = fx.stroke.width;
    ctx.strokeRect(
      layer.x - fx.stroke.width / 2,
      layer.y - fx.stroke.width / 2,
      layer.width + fx.stroke.width,
      layer.height + fx.stroke.width,
    );
    ctx.restore();
  }
}

function drawRasterLayer(ctx: CanvasRenderingContext2D, layer: Layer) {
  const canvas = getLayerCanvas(layer.id);
  if (!canvas) return;
  ctx.save();
  ctx.translate(layer.x + layer.width / 2, layer.y + layer.height / 2);
  ctx.rotate((layer.rotation * Math.PI) / 180);
  ctx.translate(-layer.width / 2, -layer.height / 2);
  ctx.globalAlpha = layer.opacity / 100;
  ctx.globalCompositeOperation = BLEND_MAP[layer.blendMode] ?? "source-over";
  ctx.drawImage(canvas, 0, 0, layer.width, layer.height);
  ctx.restore();
}

function drawLayer(ctx: CanvasRenderingContext2D, layer: Layer) {
  if (!layer.visible) return;
  const paint = () => {
    if (layer.kind === "text") drawTextLayer(ctx, layer);
    else if (layer.kind === "shape") drawShapeLayer(ctx, layer);
    else drawRasterLayer(ctx, layer);
  };
  applyLayerEffects(ctx, layer, paint);
}

function drawMarchingAnts(
  ctx: CanvasRenderingContext2D,
  selection: SelectionState,
  phase: number,
) {
  if (selection.kind === "none" || (!selection.bounds && !selection.path)) return;
  ctx.save();
  ctx.setLineDash([4, 4]);
  ctx.lineDashOffset = -phase;
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = 1;
  ctx.beginPath();
  if (selection.path && selection.path.length > 1) {
    selection.path.forEach((p, i) => {
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
    ctx.closePath();
  } else if (selection.bounds) {
    const b = selection.bounds;
    if (selection.kind === "ellipse") {
      ctx.ellipse(
        b.x + b.w / 2,
        b.y + b.h / 2,
        Math.abs(b.w) / 2,
        Math.abs(b.h) / 2,
        0,
        0,
        Math.PI * 2,
      );
    } else {
      ctx.rect(b.x, b.y, b.w, b.h);
    }
  }
  ctx.stroke();
  ctx.strokeStyle = "#000";
  ctx.lineDashOffset = -phase + 4;
  ctx.stroke();
  ctx.restore();
}

function drawTransformHandles(
  ctx: CanvasRenderingContext2D,
  layer: Layer,
  zoom: number,
) {
  const hs = 6 / zoom;
  ctx.save();
  ctx.strokeStyle = "#1b63ff";
  ctx.lineWidth = 1 / zoom;
  ctx.fillStyle = "#fff";
  ctx.strokeRect(layer.x, layer.y, layer.width, layer.height);
  const points = [
    [layer.x, layer.y],
    [layer.x + layer.width / 2, layer.y],
    [layer.x + layer.width, layer.y],
    [layer.x + layer.width, layer.y + layer.height / 2],
    [layer.x + layer.width, layer.y + layer.height],
    [layer.x + layer.width / 2, layer.y + layer.height],
    [layer.x, layer.y + layer.height],
    [layer.x, layer.y + layer.height / 2],
  ];
  for (const [px, py] of points) {
    ctx.fillRect(px - hs / 2, py - hs / 2, hs, hs);
    ctx.strokeRect(px - hs / 2, py - hs / 2, hs, hs);
  }
  // rotation handle
  const rx = layer.x + layer.width / 2;
  const ry = layer.y - 24 / zoom;
  ctx.beginPath();
  ctx.moveTo(layer.x + layer.width / 2, layer.y);
  ctx.lineTo(rx, ry);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(rx, ry, hs, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export type RenderOverlay = {
  guides?: { x?: number; y?: number }[];
  cropBox?: { x: number; y: number; w: number; h: number } | null;
  draftPath?: { x: number; y: number }[] | null;
  showTransform?: boolean;
  antsPhase?: number;
};

export function renderDocument(
  display: HTMLCanvasElement,
  doc: EditorDocument,
  viewport: ViewportState,
  overlay: RenderOverlay = {},
) {
  const ctx = display.getContext("2d");
  if (!ctx) return;

  const dpr = typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1;
  const cssW = display.clientWidth || display.width;
  const cssH = display.clientHeight || display.height;
  if (display.width !== Math.floor(cssW * dpr) || display.height !== Math.floor(cssH * dpr)) {
    display.width = Math.floor(cssW * dpr);
    display.height = Math.floor(cssH * dpr);
  }

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, cssW, cssH);

  // workspace backdrop
  ctx.fillStyle = "#1a1d27";
  ctx.fillRect(0, 0, cssW, cssH);

  ctx.save();
  ctx.translate(cssW / 2 + viewport.panX, cssH / 2 + viewport.panY);
  ctx.scale(viewport.zoom, viewport.zoom);
  ctx.translate(-doc.width / 2, -doc.height / 2);

  // document shadow
  ctx.shadowColor = "rgba(0,0,0,0.35)";
  ctx.shadowBlur = 24 / viewport.zoom;
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, doc.width, doc.height);
  ctx.shadowBlur = 0;

  // background
  if (doc.background.mode === "transparent") {
    drawCheckerboard(ctx, doc.width, doc.height, dpr);
  } else if (doc.background.mode === "white") {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, doc.width, doc.height);
  } else if (doc.background.mode === "black") {
    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, doc.width, doc.height);
  } else {
    ctx.fillStyle = doc.background.color;
    ctx.fillRect(0, 0, doc.width, doc.height);
  }

  // clip to document
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, doc.width, doc.height);
  ctx.clip();

  const stack = [...doc.layers].reverse();
  for (const layer of stack) {
    if (layer.kind === "group") continue;
    drawLayer(ctx, layer);
  }
  ctx.restore();

  // overlays in doc space
  if (overlay.guides) {
    ctx.save();
    ctx.strokeStyle = "#ff3d8a";
    ctx.lineWidth = 1 / viewport.zoom;
    for (const g of overlay.guides) {
      if (g.x != null) {
        ctx.beginPath();
        ctx.moveTo(g.x, -40);
        ctx.lineTo(g.x, doc.height + 40);
        ctx.stroke();
      }
      if (g.y != null) {
        ctx.beginPath();
        ctx.moveTo(-40, g.y);
        ctx.lineTo(doc.width + 40, g.y);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  drawMarchingAnts(ctx, doc.selection, overlay.antsPhase ?? 0);

  if (overlay.cropBox) {
    const b = overlay.cropBox;
    ctx.save();
    ctx.fillStyle = "rgba(0,0,0,0.45)";
    ctx.fillRect(0, 0, doc.width, doc.height);
    ctx.clearRect(b.x, b.y, b.w, b.h);
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 1 / viewport.zoom;
    ctx.strokeRect(b.x, b.y, b.w, b.h);
    ctx.restore();
  }

  if (overlay.draftPath && overlay.draftPath.length > 1) {
    ctx.save();
    ctx.strokeStyle = "#1b63ff";
    ctx.lineWidth = 1.5 / viewport.zoom;
    ctx.beginPath();
    overlay.draftPath.forEach((p, i) => {
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
    ctx.stroke();
    ctx.restore();
  }

  if (overlay.showTransform && doc.activeLayerId) {
    const active = doc.layers.find((l) => l.id === doc.activeLayerId);
    if (active && active.kind !== "group") {
      drawTransformHandles(ctx, active, viewport.zoom);
    }
  }

  ctx.restore();
}

/** Flatten document to an offscreen canvas for export. */
export function flattenDocument(doc: EditorDocument): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = doc.width;
  canvas.height = doc.height;
  const ctx = canvas.getContext("2d")!;
  if (doc.background.mode === "transparent") {
    // leave transparent
  } else if (doc.background.mode === "white") {
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, doc.width, doc.height);
  } else if (doc.background.mode === "black") {
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, doc.width, doc.height);
  } else {
    ctx.fillStyle = doc.background.color;
    ctx.fillRect(0, 0, doc.width, doc.height);
  }
  const stack = [...doc.layers].reverse();
  for (const layer of stack) {
    if (layer.kind === "group" || !layer.visible) continue;
    drawLayer(ctx, layer);
  }
  return canvas;
}

export function screenToDoc(
  clientX: number,
  clientY: number,
  rect: DOMRect,
  doc: EditorDocument,
  viewport: ViewportState,
): { x: number; y: number } {
  const cx = clientX - rect.left;
  const cy = clientY - rect.top;
  const x =
    (cx - rect.width / 2 - viewport.panX) / viewport.zoom + doc.width / 2;
  const y =
    (cy - rect.height / 2 - viewport.panY) / viewport.zoom + doc.height / 2;
  return { x, y };
}
