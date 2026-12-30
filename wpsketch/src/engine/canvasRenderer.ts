import type {
  BlendMode,
  EditorDocument,
  Guide,
  Layer,
  SelectionState,
  Slice,
  ViewportState,
} from "@/types/editor";
import { getLayerCanvas } from "./layerCanvas";
import { renderStack } from "./layerTree";
import { handlePoints, type Handle } from "./move/transformBox";
import { maskOutline } from "./selectionMask";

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

/** Fill a document-space rectangle with the screen-space transparency grid. */
function drawCheckerboard(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  dpr: number,
) {
  const m = ctx.getTransform();
  const pattern = checkerPattern(ctx, dpr);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (pattern) {
    pattern.setTransform(new DOMMatrix().translate(Math.round(m.e), Math.round(m.f)));
    ctx.fillStyle = pattern;
  } else {
    ctx.fillStyle = "#ffffff";
  }
  ctx.fillRect(m.e + x * m.a, m.f + y * m.d, w * m.a, h * m.d);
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

export function drawLayer(ctx: CanvasRenderingContext2D, layer: Layer) {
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
  doc: EditorDocument,
  selection: SelectionState,
  phase: number,
  zoom: number,
) {
  if (selection.kind === "none" || (!selection.bounds && !selection.path)) return;
  const dash = 4 / zoom;
  ctx.save();
  ctx.setLineDash([dash, dash]);
  ctx.lineDashOffset = -phase / zoom;
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = 1 / zoom;
  ctx.beginPath();
  const outline = selection.kind === "mask" ? maskOutline(doc, selection) : null;
  if (outline) {
    ctx.stroke(outline);
    ctx.strokeStyle = "#000";
    ctx.lineDashOffset = (-phase + 4) / zoom;
    ctx.stroke(outline);
    ctx.restore();
    return;
  }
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
  ctx.lineDashOffset = (-phase + 4) / zoom;
  ctx.stroke();
  ctx.restore();
}

function drawTransformHandles(
  ctx: CanvasRenderingContext2D,
  layer: Layer,
  zoom: number,
) {
  const hp = handlePoints(layer, zoom);
  if (!hp) return;
  const { points, box } = hp;
  const hs = 6 / zoom;
  const px = 1 / zoom;
  ctx.save();
  ctx.strokeStyle = "#1b63ff";
  ctx.lineWidth = px;
  ctx.fillStyle = "#fff";

  ctx.beginPath();
  (["nw", "ne", "se", "sw"] as const).forEach((h, i) => (i ? ctx.lineTo(points[h].x, points[h].y) : ctx.moveTo(points[h].x, points[h].y)));
  ctx.closePath();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(points.n.x, points.n.y);
  ctx.lineTo(points.rotate.x, points.rotate.y);
  ctx.stroke();

  const squares: Handle[] = ["nw", "ne", "se", "sw"];
  if (box.w * zoom >= 24) squares.push("n", "s");
  if (box.h * zoom >= 24) squares.push("e", "w");
  for (const h of squares) {
    const p = points[h];
    ctx.fillRect(p.x - hs / 2, p.y - hs / 2, hs, hs);
    ctx.strokeRect(p.x - hs / 2, p.y - hs / 2, hs, hs);
  }
  ctx.beginPath();
  ctx.arc(points.rotate.x, points.rotate.y, hs, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawGrid(ctx: CanvasRenderingContext2D, w: number, h: number, zoom: number) {
  const major = 64;
  const minor = 16;
  ctx.save();
  ctx.lineWidth = 1 / zoom;

  if (minor * zoom >= 6) {
    ctx.strokeStyle = "rgba(128, 140, 165, 0.22)";
    ctx.beginPath();
    for (let x = minor; x < w; x += minor) {
      if (x % major === 0) continue;
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
    }
    for (let y = minor; y < h; y += minor) {
      if (y % major === 0) continue;
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
    }
    ctx.stroke();
  }

  ctx.strokeStyle = "rgba(95, 130, 210, 0.45)";
  ctx.beginPath();
  for (let x = major; x < w; x += major) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
  }
  for (let y = major; y < h; y += major) {
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
  }
  ctx.stroke();

  if (zoom >= 8) {
    ctx.strokeStyle = "rgba(128, 140, 165, 0.25)";
    ctx.beginPath();
    for (let x = 1; x < w; x += 1) {
      if (x % minor === 0) continue;
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
    }
    for (let y = 1; y < h; y += 1) {
      if (y % minor === 0) continue;
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
    }
    ctx.stroke();
  }
  ctx.restore();
}

function drawUserGuides(
  ctx: CanvasRenderingContext2D,
  guides: Guide[],
  doc: EditorDocument,
  zoom: number,
  activeGuideId?: string | null,
) {
  if (!guides.length) return;
  const reach = 12000 / zoom;
  ctx.save();
  ctx.lineWidth = 1 / zoom;
  for (const g of guides) {
    ctx.strokeStyle = g.id === activeGuideId ? "#38bdf8" : "#00d4ff";
    ctx.beginPath();
    if (g.axis === "x") {
      ctx.moveTo(g.pos, -reach);
      ctx.lineTo(g.pos, doc.height + reach);
    } else {
      ctx.moveTo(-reach, g.pos);
      ctx.lineTo(doc.width + reach, g.pos);
    }
    ctx.stroke();
  }
  ctx.restore();
}

function drawSlices(ctx: CanvasRenderingContext2D, slices: Slice[], zoom: number) {
  if (!slices.length) return;
  ctx.save();
  ctx.lineWidth = 1 / zoom;
  const fontPx = Math.max(9, 11 / zoom);
  ctx.font = `600 ${fontPx}px ui-monospace, monospace`;
  ctx.textBaseline = "top";

  slices.forEach((s, idx) => {
    ctx.strokeStyle = "#f59e0b";
    ctx.strokeRect(s.x, s.y, s.w, s.h);
    const label = `${String(idx + 1).padStart(2, "0")}${s.name ? ` ${s.name}` : ""}`;
    const padX = 4 / zoom;
    const padY = 2 / zoom;
    const tagW = Math.min(s.w, ctx.measureText(label).width + padX * 2);
    const tagH = fontPx + padY * 2;
    ctx.fillStyle = "rgba(245, 158, 11, 0.9)";
    ctx.fillRect(s.x, s.y, tagW, tagH);
    ctx.fillStyle = "#0a1020";
    ctx.fillText(label, s.x + padX, s.y + padY);
  });
  ctx.restore();
}

export type RenderOverlay = {
  /** Pink smart-alignment guides while dragging */
  guides?: { x?: number; y?: number }[];
  /** Persistent cyan user guides */
  userGuides?: Guide[];
  activeGuideId?: string | null;
  /** Temporary guide being dragged from a ruler */
  previewGuide?: { axis: "x" | "y"; pos: number } | null;
  slices?: Slice[];
  cropBox?: { x: number; y: number; w: number; h: number } | null;
  draftPath?: { x: number; y: number }[] | null;
  /** Live shape while the Shape tool is dragged */
  draftShape?: Layer | null;
  /** In-progress marquee. The committed selection stays in the document while this is dragged. */
  draftSelection?: SelectionState | null;
  /** New-selection drags replace the outline already on the canvas. */
  hideSelection?: boolean;
  showTransform?: boolean;
  showGrid?: boolean;
  showLayerEdges?: boolean;
  showSelectionEdges?: boolean;
  patternPreview?: boolean;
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

  ctx.save();
  ctx.translate(cssW / 2 + viewport.panX, cssH / 2 + viewport.panY);
  ctx.scale(viewport.zoom, viewport.zoom);
  ctx.translate(-doc.width / 2, -doc.height / 2);

  if (!overlay.patternPreview) {
    ctx.shadowColor = "rgba(0,0,0,0.35)";
    ctx.shadowBlur = 24 / viewport.zoom;
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, doc.width, doc.height);
    ctx.shadowBlur = 0;
  }

  if (overlay.patternPreview) {
    const flat = flattenDocument(doc);
    const minX = (-cssW / 2 - viewport.panX) / viewport.zoom + doc.width / 2;
    const maxX = (cssW / 2 - viewport.panX) / viewport.zoom + doc.width / 2;
    const minY = (-cssH / 2 - viewport.panY) / viewport.zoom + doc.height / 2;
    const maxY = (cssH / 2 - viewport.panY) / viewport.zoom + doc.height / 2;
    const startCol = Math.max(-6, Math.floor(minX / doc.width));
    const endCol = Math.min(6, Math.ceil(maxX / doc.width));
    const startRow = Math.max(-6, Math.floor(minY / doc.height));
    const endRow = Math.min(6, Math.ceil(maxY / doc.height));

    const totalX = startCol * doc.width;
    const totalY = startRow * doc.height;
    const totalW = (endCol - startCol) * doc.width;
    const totalH = (endRow - startRow) * doc.height;
    drawCheckerboard(ctx, totalX, totalY, totalW, totalH, dpr);

    for (let r = startRow; r < endRow; r++) {
      for (let c = startCol; c < endCol; c++) {
        ctx.drawImage(flat, c * doc.width, r * doc.height);
      }
    }
    ctx.save();
    ctx.strokeStyle = "rgba(27, 99, 255, 0.7)";
    ctx.lineWidth = 1.5 / viewport.zoom;
    ctx.strokeRect(0, 0, doc.width, doc.height);
    ctx.restore();
  } else {
    // Like Photoshop: only layers have color; anything they don't cover is transparent.
    drawCheckerboard(ctx, 0, 0, doc.width, doc.height, dpr);

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, doc.width, doc.height);
    ctx.clip();

    for (const layer of renderStack(doc)) drawLayer(ctx, layer);
    // Same clip as committed layers, so a shape drawn past the canvas edge does not flash and then vanish.
    if (overlay.draftShape) drawShapeLayer(ctx, overlay.draftShape);
    ctx.restore();
  }

  if (overlay.showGrid) {
    drawGrid(ctx, doc.width, doc.height, viewport.zoom);
  }

  if (overlay.showLayerEdges && doc.activeLayerId) {
    const active = doc.layers.find((l) => l.id === doc.activeLayerId);
    if (active && active.kind !== "group") {
      ctx.save();
      ctx.strokeStyle = "#38bdf8";
      ctx.lineWidth = 1 / viewport.zoom;
      ctx.strokeRect(active.x, active.y, active.width, active.height);
      ctx.restore();
    }
  }

  if (overlay.slices && overlay.slices.length > 0) {
    drawSlices(ctx, overlay.slices, viewport.zoom);
  }

  if (overlay.userGuides && overlay.userGuides.length > 0) {
    drawUserGuides(ctx, overlay.userGuides, doc, viewport.zoom, overlay.activeGuideId);
  }

  if (overlay.previewGuide) {
    drawUserGuides(
      ctx,
      [{ id: "__preview__", axis: overlay.previewGuide.axis, pos: overlay.previewGuide.pos }],
      doc,
      viewport.zoom,
      "__preview__",
    );
  }

  if (overlay.guides && overlay.guides.length > 0) {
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

  if (overlay.showSelectionEdges !== false) {
    if (!overlay.hideSelection) {
      drawMarchingAnts(ctx, doc, doc.selection, overlay.antsPhase ?? 0, viewport.zoom);
    }
    if (overlay.draftSelection && overlay.draftSelection.kind !== "none") {
      drawMarchingAnts(ctx, doc, overlay.draftSelection, overlay.antsPhase ?? 0, viewport.zoom);
    }
  }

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

  if (overlay.draftShape && overlay.patternPreview) drawShapeLayer(ctx, overlay.draftShape);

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

/**
 * Flatten document to an offscreen canvas for export. Uncovered areas stay transparent;
 * pass `matte` for formats without alpha (JPEG / PDF).
 */
export function flattenDocument(doc: EditorDocument, matte?: string): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = doc.width;
  canvas.height = doc.height;
  const ctx = canvas.getContext("2d")!;
  if (matte) {
    ctx.fillStyle = matte;
    ctx.fillRect(0, 0, doc.width, doc.height);
  }
  for (const layer of renderStack(doc)) drawLayer(ctx, layer);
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
