"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  renderDocument,
  screenToDoc,
} from "@/engine/canvasRenderer";
import {
  cloneStampStroke,
  floodFill,
  localBlurSharpen,
  magicWandSelect,
  paintBrushStroke,
  paintGradient,
  sampleColor,
} from "@/engine/rasterTools";
import { getLayerCanvas } from "@/engine/layerCanvas";
import { canvasFromSelection, pointInSelection, rememberMask, translateSelection } from "@/engine/selectionMask";
import { pickShapeAt } from "@/engine/move/hitTest";
import { useEditorStore } from "@/store/useEditorStore";
import { LocalSaveNote } from "./LocalSaveNote";
import { useMoveTool } from "./canvas/useMoveTool";
import type { EditorDocument, Guide, Layer, SelectionMode, ViewportState } from "@/types/editor";

function shapeBox(start: { x: number; y: number }, end: { x: number; y: number }, square: boolean) {
  let x2 = end.x;
  let y2 = end.y;
  if (square) {
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const side = Math.max(Math.abs(dx), Math.abs(dy));
    x2 = start.x + Math.sign(dx || 1) * side;
    y2 = start.y + Math.sign(dy || 1) * side;
  }
  return {
    x: Math.min(start.x, x2),
    y: Math.min(start.y, y2),
    w: Math.abs(x2 - start.x) || 40,
    h: Math.abs(y2 - start.y) || 40,
  };
}

function shapePreview(path: { x: number; y: number }[] | null, mode: DragMode): Layer | null {
  if (mode !== "shape" || !path || path.length < 2) return null;
  const start = path[0];
  const end = path[path.length - 1];
  const box = shapeBox(start, end, false);
  const opts = useEditorStore.getState().toolOptions;
  return {
    id: "__draft_shape__",
    name: "Shape",
    kind: "shape",
    visible: true,
    locked: false,
    opacity: 100,
    blendMode: "normal",
    x: box.x,
    y: box.y,
    width: box.w,
    height: box.h,
    rotation: 0,
    parentId: null,
    effects: {},
    shape: {
      shape: opts.shapeType,
      fill: opts.shapeFill,
      stroke: opts.shapeStroke,
      strokeWidth: opts.shapeStrokeWidth,
      cornerRadius: opts.shapeCornerRadius,
      points: opts.shapeType === "star" ? 5 : 6,
    },
  };
}

type DragMode =
  | null
  | "pan"
  | "brush"
  | "move"
  | "marquee"
  | "selmove"
  | "lasso"
  | "shape"
  | "gradient"
  | "crop"
  | "clone"
  | "heal"
  | "blur"
  | "pen"
  | "guide";

function combineModeFromEvent(e: { shiftKey: boolean; altKey: boolean }): SelectionMode {
  if (e.shiftKey && e.altKey) return "intersect";
  if (e.shiftKey) return "add";
  if (e.altKey) return "subtract";
  return useEditorStore.getState().toolOptions.selectionMode;
}

const RULER_STEPS = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000];

function pickRulerStep(zoom: number): number {
  const targetPx = 70;
  for (const s of RULER_STEPS) {
    if (s * zoom >= targetPx) return s;
  }
  return 5000;
}

function paintHorizontalRuler(
  canvas: HTMLCanvasElement,
  doc: EditorDocument,
  viewport: ViewportState,
  cursorDocX: number | null,
) {
  const dpr = window.devicePixelRatio || 1;
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  if (!w || !h) return;
  if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
  }
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const cs = getComputedStyle(canvas);
  const textCol = cs.getPropertyValue("--pp-dim").trim() || "#8b93a7";
  const lineCol = cs.getPropertyValue("--c-line").trim() || "rgba(255,255,255,0.12)";

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);

  const step = pickRulerStep(viewport.zoom);
  const minor = step / 5;
  const docLeft = (-w / 2 - viewport.panX) / viewport.zoom + doc.width / 2;
  const docRight = (w / 2 - viewport.panX) / viewport.zoom + doc.width / 2;
  const start = Math.floor(docLeft / minor) * minor;

  ctx.strokeStyle = textCol;
  ctx.fillStyle = textCol;
  ctx.lineWidth = 1;
  ctx.font = "9px ui-monospace, monospace";
  ctx.textBaseline = "top";

  ctx.beginPath();
  for (let v = start; v <= docRight; v += minor) {
    const sx = Math.round((v - doc.width / 2) * viewport.zoom + w / 2 + viewport.panX) + 0.5;
    const isMajor = Math.abs(Math.round(v / step) * step - v) < 1e-4;
    ctx.moveTo(sx, isMajor ? 2 : h - 5);
    ctx.lineTo(sx, h);
    if (isMajor) {
      ctx.fillText(String(Math.round(v)), sx + 3, 2);
    }
  }
  ctx.stroke();

  ctx.strokeStyle = lineCol;
  ctx.beginPath();
  ctx.moveTo(0, h - 0.5);
  ctx.lineTo(w, h - 0.5);
  ctx.stroke();

  if (cursorDocX != null) {
    const cx = Math.round((cursorDocX - doc.width / 2) * viewport.zoom + w / 2 + viewport.panX) + 0.5;
    ctx.strokeStyle = "#1b63ff";
    ctx.beginPath();
    ctx.moveTo(cx, 0);
    ctx.lineTo(cx, h);
    ctx.stroke();
  }
}

function paintVerticalRuler(
  canvas: HTMLCanvasElement,
  doc: EditorDocument,
  viewport: ViewportState,
  cursorDocY: number | null,
) {
  const dpr = window.devicePixelRatio || 1;
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  if (!w || !h) return;
  if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
  }
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const cs = getComputedStyle(canvas);
  const textCol = cs.getPropertyValue("--pp-dim").trim() || "#8b93a7";
  const lineCol = cs.getPropertyValue("--c-line").trim() || "rgba(255,255,255,0.12)";

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);

  const step = pickRulerStep(viewport.zoom);
  const minor = step / 5;
  const docTop = (-h / 2 - viewport.panY) / viewport.zoom + doc.height / 2;
  const docBottom = (h / 2 - viewport.panY) / viewport.zoom + doc.height / 2;
  const start = Math.floor(docTop / minor) * minor;

  ctx.strokeStyle = textCol;
  ctx.fillStyle = textCol;
  ctx.lineWidth = 1;
  ctx.font = "9px ui-monospace, monospace";
  ctx.textBaseline = "top";

  ctx.beginPath();
  for (let v = start; v <= docBottom; v += minor) {
    const sy = Math.round((v - doc.height / 2) * viewport.zoom + h / 2 + viewport.panY) + 0.5;
    const isMajor = Math.abs(Math.round(v / step) * step - v) < 1e-4;
    ctx.moveTo(isMajor ? 2 : w - 5, sy);
    ctx.lineTo(w, sy);
    if (isMajor) {
      ctx.save();
      ctx.translate(2, sy + 3);
      ctx.rotate(-Math.PI / 2);
      ctx.textAlign = "right";
      ctx.fillText(String(Math.round(v)), 0, 0);
      ctx.restore();
    }
  }
  ctx.stroke();

  ctx.strokeStyle = lineCol;
  ctx.beginPath();
  ctx.moveTo(w - 0.5, 0);
  ctx.lineTo(w - 0.5, h);
  ctx.stroke();

  if (cursorDocY != null) {
    const cy = Math.round((cursorDocY - doc.height / 2) * viewport.zoom + h / 2 + viewport.panY) + 0.5;
    ctx.strokeStyle = "#1b63ff";
    ctx.beginPath();
    ctx.moveTo(0, cy);
    ctx.lineTo(w, cy);
    ctx.stroke();
  }
}

export function CanvasViewport() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const hRulerRef = useRef<HTMLCanvasElement>(null);
  const vRulerRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const dragMode = useRef<DragMode>(null);
  const dragStart = useRef<{ x: number; y: number } | null>(null);
  const strokePts = useRef<{ x: number; y: number }[]>([]);
  const draggingGuideId = useRef<string | null>(null);
  const rulerGuide = useRef<{ axis: "x" | "y"; pos: number } | null>(null);
  const cursorDoc = useRef<{ x: number; y: number } | null>(null);
  const antsPhase = useRef(0);
  const panOrigin = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);
  const guides = useRef<{ x?: number; y?: number }[]>([]);
  const draftPath = useRef<{ x: number; y: number }[] | null>(null);
  const polyLasso = useRef<{ x: number; y: number }[]>([]);
  const draftSelection = useRef<EditorDocument["selection"] | null>(null);
  const selectionCombine = useRef<SelectionMode>("new");
  const selectionMove = useRef<{ x: number; y: number; sel: EditorDocument["selection"] } | null>(null);
  const marqueeMoved = useRef(false);
  const strokeBase = useRef<HTMLCanvasElement | null>(null);
  const touches = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ dist: number; midX: number; midY: number; zoom: number; panX: number; panY: number } | null>(null);
  const [hoverGuideAxis, setHoverGuideAxis] = useState<"x" | "y" | null>(null);
  const [moveCursor, setMoveCursor] = useState("default");
  const [shapeCursor, setShapeCursor] = useState("crosshair");
  const [shapeTip, setShapeTip] = useState<{ x: number; y: number; w: number; h: number } | null>(null);

  const doc = useEditorStore((s) =>
    s.documents.find((d) => d.id === s.activeDocumentId) ?? null,
  );
  const viewport = useEditorStore((s) => s.viewport);
  const view = useEditorStore((s) => s.view);
  const tool = useEditorStore((s) => s.tool);
  const toolOptions = useEditorStore((s) => s.toolOptions);
  const foreground = useEditorStore((s) => s.foreground);
  const background = useEditorStore((s) => s.background);
  const spacePan = useEditorStore((s) => s.spacePan);
  const renderTick = useEditorStore((s) => s.renderTick);
  const cropBox = useEditorStore((s) => s.cropBox);
  const cloneSource = useEditorStore((s) => s.cloneSource);
  const marqueeMode = useEditorStore((s) => s.marqueeMode);
  const lassoMode = useEditorStore((s) => s.lassoMode);

  const paintRulers = useCallback(() => {
    const s = useEditorStore.getState();
    const live = s.activeDocument();
    if (!s.view.rulers || !live) return;
    if (hRulerRef.current) {
      paintHorizontalRuler(hRulerRef.current, live, s.viewport, cursorDoc.current?.x ?? null);
    }
    if (vRulerRef.current) {
      paintVerticalRuler(vRulerRef.current, live, s.viewport, cursorDoc.current?.y ?? null);
    }
  }, []);

  // Read the live document. Pointer-up commits a shape and repaints in the same turn,
  // before React has re-rendered with that layer, and a stale document made the shape blink away.
  const paint = useCallback(() => {
    const canvas = canvasRef.current;
    const s = useEditorStore.getState();
    const live = s.activeDocument();
    if (!canvas || !live) return;
    const extras = s.view.extras;
    const drafting = dragMode.current === "marquee" && !!draftSelection.current;
    renderDocument(canvas, live, s.viewport, {
      guides: extras && s.view.show.smartGuides ? guides.current : undefined,
      userGuides: extras && s.view.show.guides ? live.guides : undefined,
      activeGuideId: draggingGuideId.current,
      previewGuide: rulerGuide.current,
      slices: extras && s.view.show.slices ? live.slices : undefined,
      cropBox: s.cropBox,
      draftPath: dragMode.current === "shape" ? null : draftPath.current,
      draftShape: shapePreview(draftPath.current, dragMode.current),
      draftSelection: drafting ? draftSelection.current : null,
      // A new marquee replaces the current outline. Add, subtract, and intersect keep it visible.
      hideSelection: drafting && selectionCombine.current === "new",
      showTransform: s.tool === "move" && s.toolOptions.showTransform && (!extras || s.view.show.targetPath),
      showGrid: extras && s.view.show.grid,
      showLayerEdges: extras && s.view.show.layerEdges,
      showSelectionEdges: !extras ? false : s.view.show.selectionEdges,
      patternPreview: s.view.patternPreview,
      antsPhase: antsPhase.current,
    });
    paintRulers();
  }, [paintRulers]);

  const moveTool = useMoveTool({
    paint,
    setGuides: (g) => {
      guides.current = g;
    },
  });

  useEffect(() => {
    paint();
  }, [paint, renderTick, doc, viewport, view, cropBox, tool, toolOptions.showTransform]);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const update = () => {
      const w = Math.max(120, el.clientWidth - (view.rulers ? 20 : 0));
      const h = Math.max(120, el.clientHeight - (view.rulers ? 20 : 0));
      useEditorStore.getState().setViewportBox({ width: w, height: h });
      paint();
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [view.rulers, paint]);

  useEffect(() => {
    let raf = 0;
    const loop = () => {
      antsPhase.current = (antsPhase.current + 0.4) % 16;
      const live = useEditorStore.getState().activeDocument();
      if ((live && live.selection.kind !== "none") || draftSelection.current) paint();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [paint]);

  const getDocPoint = (e: { clientX: number; clientY: number }) => {
    const canvas = canvasRef.current;
    const s = useEditorStore.getState();
    const live = s.activeDocument();
    if (!canvas || !live) return { x: 0, y: 0 };
    return screenToDoc(e.clientX, e.clientY, canvas.getBoundingClientRect(), live, s.viewport);
  };

  const activeLayer = () => {
    if (!doc?.activeLayerId) return null;
    return doc.layers.find((l) => l.id === doc.activeLayerId) ?? null;
  };

  const snapshotLayer = (layerId: string) => {
    const src = getLayerCanvas(layerId);
    if (!src) return null;
    const copy = document.createElement("canvas");
    copy.width = src.width;
    copy.height = src.height;
    copy.getContext("2d")?.drawImage(src, 0, 0);
    return copy;
  };

  const restoreOutsideSelection = (layerId: string, layerX: number, layerY: number) => {
    const current = useEditorStore.getState().activeDocument();
    const canvas = getLayerCanvas(layerId);
    const base = strokeBase.current;
    if (!current || !canvas || !base || current.selection.kind === "none") return;
    const mask = canvasFromSelection(current, current.selection);
    if (!mask) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const painted = snapshotLayer(layerId);
    if (!painted) return;
    const clipped = document.createElement("canvas");
    clipped.width = canvas.width;
    clipped.height = canvas.height;
    const cctx = clipped.getContext("2d");
    if (!cctx) return;
    cctx.drawImage(painted, 0, 0);
    cctx.globalCompositeOperation = "destination-in";
    cctx.drawImage(mask, -layerX, -layerY);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(base, 0, 0);
    ctx.drawImage(clipped, 0, 0);
  };

  const findGuideNear = (pt: { x: number; y: number }): Guide | null => {
    if (!doc || !view.extras || !view.show.guides || view.lockGuides) return null;
    const tol = 5 / viewport.zoom;
    for (const g of doc.guides ?? []) {
      const dist = g.axis === "x" ? Math.abs(pt.x - g.pos) : Math.abs(pt.y - g.pos);
      if (dist <= tol) return g;
    }
    return null;
  };

  const startRulerDrag = (axis: "x" | "y", e: React.PointerEvent) => {
    if (!doc) return;
    e.preventDefault();
    const pt = getDocPoint(e);
    rulerGuide.current = { axis, pos: Math.round(axis === "x" ? pt.x : pt.y) };
    paint();

    const onMove = (ev: PointerEvent) => {
      const p = getDocPoint(ev);
      rulerGuide.current = { axis, pos: Math.round(axis === "x" ? p.x : p.y) };
      cursorDoc.current = p;
      paint();
    };
    const onUp = (ev: PointerEvent) => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      const canvas = canvasRef.current;
      const preview = rulerGuide.current;
      rulerGuide.current = null;
      if (canvas && preview) {
        const r = canvas.getBoundingClientRect();
        const inside =
          ev.clientX >= r.left &&
          ev.clientX <= r.right &&
          ev.clientY >= r.top &&
          ev.clientY <= r.bottom;
        if (inside) {
          useEditorStore.getState().addGuide(preview.axis, preview.pos);
        }
      }
      paint();
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  const pinchState = () => {
    const [a, b] = [...touches.current.values()];
    return {
      dist: Math.hypot(a.x - b.x, a.y - b.y) || 1,
      midX: (a.x + b.x) / 2,
      midY: (a.y + b.y) / 2,
    };
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if (!doc) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      /* Some browsers reject capture when the pointer is already gone. */
    }
    if (e.pointerType === "touch") {
      touches.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (touches.current.size === 2) {
        moveTool.end();
        dragMode.current = null;
        draftPath.current = null;
        pinch.current = { ...pinchState(), zoom: viewport.zoom, panX: viewport.panX, panY: viewport.panY };
        paint();
        return;
      }
      if (touches.current.size > 2 || pinch.current) return;
    }
    if (e.button === 2) return;
    const pt = getDocPoint(e);
    dragStart.current = pt;
    strokePts.current = [pt];
    guides.current = [];
    if (!(tool === "lasso" && lassoMode === "polygon" && polyLasso.current.length)) {
      draftPath.current = null;
    }

    const pan = spacePan || tool === "hand" || e.button === 1;
    if (pan) {
      dragMode.current = "pan";
      panOrigin.current = {
        x: e.clientX,
        y: e.clientY,
        panX: viewport.panX,
        panY: viewport.panY,
      };
      return;
    }

    if (tool === "zoom") {
      const factor = e.altKey ? 1 / 1.25 : 1.25;
      useEditorStore.getState().setViewport({
        zoom: Math.min(16, Math.max(0.05, viewport.zoom * factor)),
      });
      return;
    }

    if (tool === "eyedropper") {
      const layer = activeLayer();
      if (layer) {
        const color = sampleColor(layer.id, layer.x, layer.y, pt.x, pt.y);
        if (color) useEditorStore.getState().setForeground(color);
      }
      return;
    }

    if (tool === "wand") {
      const layer = activeLayer();
      if (layer?.kind === "raster") {
        const hit = magicWandSelect(
          layer.id,
          layer.x,
          layer.y,
          pt.x,
          pt.y,
          toolOptions.wandTolerance,
        );
        if (hit) {
          const mask = document.createElement("canvas");
          const liveDoc = useEditorStore.getState().activeDocument() ?? doc;
          mask.width = liveDoc.width;
          mask.height = liveDoc.height;
          mask.getContext("2d")?.drawImage(hit.mask, layer.x, layer.y);
          const maskDataUrl = rememberMask(
            { kind: "mask", bounds: hit.bounds, path: null, maskDataUrl: null },
            mask,
          );
          useEditorStore.getState().commitSelection(
            {
              kind: "mask",
              bounds: hit.bounds,
              path: null,
              maskDataUrl,
            },
            combineModeFromEvent(e),
          );
        }
      }
      return;
    }

    if (tool === "bucket") {
      const layer = activeLayer();
      if (layer?.kind === "raster" && !layer.locked) {
        if (doc.selection.kind !== "none" && !pointInSelection(doc, doc.selection, pt)) return;
        strokeBase.current = snapshotLayer(layer.id);
        floodFill(
          layer.id,
          layer.width,
          layer.height,
          pt.x,
          pt.y,
          layer.x,
          layer.y,
          foreground,
          toolOptions.fillTolerance,
        );
        restoreOutsideSelection(layer.id, layer.x, layer.y);
        strokeBase.current = null;
        useEditorStore.getState().bump();
        void useEditorStore.getState().pushHistory("Paint bucket");
      }
      return;
    }

    if (tool === "text") {
      useEditorStore.getState().setActiveDialog({
        kind: "textPrompt",
        x: Math.round(pt.x),
        y: Math.round(pt.y),
      });
      return;
    }

    if (tool === "clone" && e.altKey) {
      useEditorStore.getState().setCloneSource(pt);
      return;
    }

    if (tool === "move") {
      const hitGuide = findGuideNear(pt);
      if (hitGuide) {
        draggingGuideId.current = hitGuide.id;
        dragMode.current = "guide";
        paint();
        return;
      }

      if (moveTool.begin(e, pt)) dragMode.current = "move";
      return;
    }

    if (tool === "brush" || tool === "eraser") {
      dragMode.current = "brush";
      const layer = activeLayer();
      if (layer?.kind === "raster" && !layer.locked) {
        strokeBase.current = snapshotLayer(layer.id);
        paintBrushStroke(layer.id, layer.x, layer.y, [pt], {
          size: toolOptions.brushSize,
          hardness: toolOptions.brushHardness,
          opacity: toolOptions.brushOpacity,
          flow: toolOptions.brushFlow,
          color: foreground,
          erase: tool === "eraser",
        });
        restoreOutsideSelection(layer.id, layer.x, layer.y);
        useEditorStore.getState().bump();
      }
      return;
    }

    if (tool === "clone" || tool === "heal") {
      dragMode.current = tool === "clone" ? "clone" : "heal";
      const layer = activeLayer();
      if (layer?.kind === "raster") strokeBase.current = snapshotLayer(layer.id);
      return;
    }

    if (tool === "blur" || tool === "sharpen") {
      dragMode.current = "blur";
      const layer = activeLayer();
      if (layer?.kind === "raster") strokeBase.current = snapshotLayer(layer.id);
      return;
    }

    if (tool === "marquee") {
      const live = useEditorStore.getState().activeDocument();
      const mode = combineModeFromEvent(e);
      selectionCombine.current = mode;
      marqueeMoved.current = false;
      draftSelection.current = null;
      // Photopea: with New selection, dragging inside the current outline moves that outline.
      if (
        mode === "new" &&
        live &&
        live.selection.kind !== "none" &&
        pointInSelection(live, live.selection, pt)
      ) {
        selectionMove.current = { x: pt.x, y: pt.y, sel: live.selection };
        dragMode.current = "selmove";
        return;
      }
      const opts = useEditorStore.getState().toolOptions;
      if (opts.marqueeStyle === "fixed") {
        const w = Math.max(1, opts.marqueeWidth);
        const h = Math.max(1, opts.marqueeHeight);
        draftSelection.current = {
          kind: marqueeMode === "ellipse" ? "ellipse" : "rect",
          bounds: { x: Math.round(pt.x), y: Math.round(pt.y), w, h },
          path: null,
          maskDataUrl: null,
        };
        useEditorStore.getState().setSelectionDraft({ w, h });
        marqueeMoved.current = true;
      }
      dragMode.current = "marquee";
      paint();
      return;
    }

    if (tool === "lasso") {
      if (!(lassoMode === "polygon" && polyLasso.current.length)) {
        selectionCombine.current = combineModeFromEvent(e);
      }
      if (lassoMode === "polygon") {
        polyLasso.current = [...polyLasso.current, pt];
        draftPath.current = [...polyLasso.current];
        paint();
        return;
      }
      dragMode.current = "lasso";
      draftPath.current = [pt];
      return;
    }

    if (tool === "pen") {
      dragMode.current = "pen";
      draftPath.current = [pt];
      return;
    }

    if (tool === "shape") {
      const hit = pickShapeAt(doc, pt);
      if (hit) {
        useEditorStore.getState().setActiveLayer(hit.id);
        if (moveTool.beginSelected(pt)) dragMode.current = "move";
        return;
      }
      dragMode.current = "shape";
      return;
    }

    if (tool === "gradient") {
      dragMode.current = "gradient";
      draftPath.current = [pt];
      return;
    }

    if (tool === "crop") {
      dragMode.current = "crop";
      useEditorStore.getState().setCropBox({ x: pt.x, y: pt.y, w: 0, h: 0 });
      return;
    }
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (e.pointerType === "touch" && touches.current.has(e.pointerId)) {
      touches.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const start = pinch.current;
      if (start && touches.current.size === 2) {
        const now = pinchState();
        useEditorStore.getState().setViewport({
          zoom: Math.min(16, Math.max(0.05, start.zoom * (now.dist / start.dist))),
          panX: start.panX + (now.midX - start.midX),
          panY: start.panY + (now.midY - start.midY),
        });
        return;
      }
    }
    if (!doc) return;
    const pt = getDocPoint(e);
    cursorDoc.current = pt;
    if (view.rulers) paintRulers();

    if (!dragMode.current) {
      if (tool === "move") {
        const hit = findGuideNear(pt);
        const nextAxis = hit?.axis ?? null;
        if (nextAxis !== hoverGuideAxis) setHoverGuideAxis(nextAxis);
        const nextCursor = hit ? "default" : moveTool.cursorAt(e, pt);
        if (nextCursor !== moveCursor) setMoveCursor(nextCursor);
      } else if (tool === "shape") {
        const nextCursor = pickShapeAt(doc, pt) ? "move" : "crosshair";
        if (nextCursor !== shapeCursor) setShapeCursor(nextCursor);
        if (hoverGuideAxis !== null) setHoverGuideAxis(null);
      } else if (tool === "marquee") {
        const live = useEditorStore.getState().activeDocument();
        const mode = useEditorStore.getState().toolOptions.selectionMode;
        const over =
          mode === "new" && live && live.selection.kind !== "none" && pointInSelection(live, live.selection, pt);
        const nextCursor = over ? "move" : "crosshair";
        if (nextCursor !== shapeCursor) setShapeCursor(nextCursor);
        if (hoverGuideAxis !== null) setHoverGuideAxis(null);
      } else if (hoverGuideAxis !== null) {
        setHoverGuideAxis(null);
      }
      return;
    }

    if (dragMode.current === "guide" && draggingGuideId.current) {
      const g = (doc.guides ?? []).find((it) => it.id === draggingGuideId.current);
      if (g) {
        useEditorStore.getState().updateGuide(g.id, g.axis === "x" ? pt.x : pt.y);
      }
      return;
    }

    if (dragMode.current === "pan" && panOrigin.current) {
      useEditorStore.getState().setViewport({
        panX: panOrigin.current.panX + (e.clientX - panOrigin.current.x),
        panY: panOrigin.current.panY + (e.clientY - panOrigin.current.y),
      });
      return;
    }

    if (dragMode.current === "move") {
      moveTool.drag(e, pt);
      return;
    }

    if (dragMode.current === "selmove" && selectionMove.current) {
      const live = useEditorStore.getState().activeDocument();
      if (!live) return;
      const dx = Math.round(pt.x - selectionMove.current.x);
      const dy = Math.round(pt.y - selectionMove.current.y);
      if (dx || dy) marqueeMoved.current = true;
      useEditorStore.getState().setSelection(translateSelection(live, selectionMove.current.sel, dx, dy));
      paint();
      return;
    }

    if (dragMode.current === "brush") {
      strokePts.current.push(pt);
      const layer = activeLayer();
      if (layer?.kind === "raster" && !layer.locked) {
        const pts = strokePts.current.slice(-2);
        paintBrushStroke(layer.id, layer.x, layer.y, pts, {
          size: toolOptions.brushSize,
          hardness: toolOptions.brushHardness,
          opacity: toolOptions.brushOpacity,
          flow: toolOptions.brushFlow,
          color: foreground,
          erase: tool === "eraser",
        });
        if (layer) restoreOutsideSelection(layer.id, layer.x, layer.y);
        useEditorStore.getState().bump();
      }
      return;
    }

    if (dragMode.current === "clone" || dragMode.current === "heal") {
      strokePts.current.push(pt);
      const layer = activeLayer();
      const src = cloneSource ?? dragStart.current;
      if (layer?.kind === "raster" && src) {
        cloneStampStroke(
          layer.id,
          layer.x,
          layer.y,
          strokePts.current.slice(-2),
          src,
          toolOptions.brushSize,
          toolOptions.brushOpacity,
        );
        if (layer) restoreOutsideSelection(layer.id, layer.x, layer.y);
        useEditorStore.getState().bump();
      }
      return;
    }

    if (dragMode.current === "blur") {
      strokePts.current.push(pt);
      const layer = activeLayer();
      if (layer?.kind === "raster") {
        localBlurSharpen(
          layer.id,
          layer.x,
          layer.y,
          [pt],
          toolOptions.brushSize,
          tool === "sharpen" ? "sharpen" : "blur",
        );
        restoreOutsideSelection(layer.id, layer.x, layer.y);
        useEditorStore.getState().bump();
      }
      return;
    }

    if (dragMode.current === "marquee" && dragStart.current) {
      const opts = useEditorStore.getState().toolOptions;
      marqueeMoved.current = true;
      if (opts.marqueeStyle === "fixed") {
        const w = Math.max(1, opts.marqueeWidth);
        const h = Math.max(1, opts.marqueeHeight);
        draftSelection.current = {
          kind: marqueeMode === "ellipse" ? "ellipse" : "rect",
          bounds: { x: Math.round(pt.x), y: Math.round(pt.y), w, h },
          path: null,
          maskDataUrl: null,
        };
        useEditorStore.getState().setSelectionDraft({ w, h });
        paint();
        return;
      }
      let w = pt.x - dragStart.current.x;
      let h = pt.y - dragStart.current.y;
      if (e.shiftKey && opts.marqueeStyle === "free") {
        const side = Math.max(Math.abs(w), Math.abs(h));
        w = Math.sign(w || 1) * side;
        h = Math.sign(h || 1) * side;
      }
      if (opts.marqueeStyle === "ratio") {
        const rw = Math.max(1, opts.marqueeWidth);
        const rh = Math.max(1, opts.marqueeHeight);
        const scale = Math.max(Math.abs(w) / rw, Math.abs(h) / rh);
        w = Math.sign(w || 1) * rw * scale;
        h = Math.sign(h || 1) * rh * scale;
      }
      const x = w >= 0 ? dragStart.current.x : dragStart.current.x + w;
      const y = h >= 0 ? dragStart.current.y : dragStart.current.y + h;
      const bounds = { x, y, w: Math.abs(w), h: Math.abs(h) };
      draftSelection.current = {
        kind: marqueeMode === "ellipse" ? "ellipse" : "rect",
        bounds,
        path: null,
        maskDataUrl: null,
      };
      useEditorStore.getState().setSelectionDraft({ w: bounds.w, h: bounds.h });
      paint();
      return;
    }

    if (
      (dragMode.current === "lasso" || dragMode.current === "pen") &&
      draftPath.current
    ) {
      draftPath.current = [...draftPath.current, pt];
      paint();
      return;
    }

    if (dragMode.current === "shape" && dragStart.current) {
      const box = shapeBox(dragStart.current, pt, e.shiftKey);
      const end = {
        x: pt.x >= dragStart.current.x ? box.x + box.w : box.x,
        y: pt.y >= dragStart.current.y ? box.y + box.h : box.y,
      };
      draftPath.current = [dragStart.current, e.shiftKey ? end : pt];
      const canvas = canvasRef.current;
      if (canvas) {
        const r = canvas.getBoundingClientRect();
        setShapeTip({
          x: e.clientX - r.left + 14,
          y: e.clientY - r.top + 16,
          w: Math.round(box.w),
          h: Math.round(box.h),
        });
      }
      paint();
      return;
    }

    if (dragMode.current === "gradient" && dragStart.current) {
      draftPath.current = [dragStart.current, pt];
      paint();
      return;
    }

    if (dragMode.current === "crop" && dragStart.current) {
      const w = pt.x - dragStart.current.x;
      let h = pt.y - dragStart.current.y;
      const aspect = toolOptions.cropAspect;
      if (aspect === "1:1") h = w;
      if (aspect === "16:9") h = w * (9 / 16);
      if (aspect === "4:3") h = w * (3 / 4);
      if (aspect === "original" && doc) h = w * (doc.height / doc.width);
      useEditorStore.getState().setCropBox({
        x: w >= 0 ? dragStart.current.x : dragStart.current.x + w,
        y: h >= 0 ? dragStart.current.y : dragStart.current.y + h,
        w: Math.abs(w),
        h: Math.abs(h),
      });
      return;
    }
  };

  const onPointerUp = (e?: React.PointerEvent) => {
    if (e?.pointerType === "touch") {
      touches.current.delete(e.pointerId);
      if (pinch.current) {
        if (touches.current.size === 0) pinch.current = null;
        dragMode.current = null;
        return;
      }
    }
    const mode = dragMode.current;
    const start = dragStart.current;
    const end = e ? getDocPoint(e) : strokePts.current[strokePts.current.length - 1];

    if (mode === "guide" && draggingGuideId.current) {
      const canvas = canvasRef.current;
      if (e && canvas) {
        const r = canvas.getBoundingClientRect();
        const outside =
          e.clientX < r.left ||
          e.clientX > r.right ||
          e.clientY < r.top ||
          e.clientY > r.bottom;
        if (outside) {
          useEditorStore.getState().removeGuide(draggingGuideId.current);
        }
      }
      draggingGuideId.current = null;
    }
    if (mode === "move") moveTool.end();
    if (mode === "brush" || mode === "clone" || mode === "heal" || mode === "blur") {
      const layer = activeLayer();
      if (layer) restoreOutsideSelection(layer.id, layer.x, layer.y);
      strokeBase.current = null;
      void useEditorStore.getState().pushHistory(
        mode === "brush" ? (tool === "eraser" ? "Erase" : "Brush") : mode,
      );
    }
    if (mode === "selmove") {
      selectionMove.current = null;
    }
    if (mode === "marquee") {
      const sel = draftSelection.current;
      const dragged = marqueeMoved.current && sel?.bounds && (sel.bounds.w >= 1 || sel.bounds.h >= 1);
      if (dragged && sel) {
        useEditorStore.getState().commitSelection(sel, selectionCombine.current);
      } else if (selectionCombine.current === "new") {
        // A click with no drag clears the selection, matching Photopea.
        useEditorStore.getState().clearSelection();
      }
      draftSelection.current = null;
      marqueeMoved.current = false;
      useEditorStore.getState().setSelectionDraft(null);
    }
    if (mode === "lasso" && draftPath.current && draftPath.current.length > 2) {
      const path = draftPath.current;
      const xs = path.map((p) => p.x);
      const ys = path.map((p) => p.y);
      const incoming = {
        kind: "lasso" as const,
        bounds: {
          x: Math.min(...xs),
          y: Math.min(...ys),
          w: Math.max(...xs) - Math.min(...xs),
          h: Math.max(...ys) - Math.min(...ys),
        },
        path,
        maskDataUrl: null,
      };
      useEditorStore.getState().commitSelection(incoming, selectionCombine.current);
    }
    if (mode === "pen" && draftPath.current && draftPath.current.length > 1) {
      const path = draftPath.current;
      const xs = path.map((p) => p.x);
      const ys = path.map((p) => p.y);
      const x = Math.min(...xs);
      const y = Math.min(...ys);
      const w = Math.max(1, Math.max(...xs) - x);
      const h = Math.max(1, Math.max(...ys) - y);
      useEditorStore.getState().addShapeLayer(x, y, w, h);
    }
    if (mode === "shape" && start && end) {
      const box = shapeBox(start, end, !!e?.shiftKey);
      useEditorStore.getState().addShapeLayer(box.x, box.y, box.w, box.h);
    }
    setShapeTip(null);
    if (mode === "gradient" && start && end) {
      const layer = activeLayer();
      if (layer?.kind === "raster" && !layer.locked) {
        const current = useEditorStore.getState().activeDocument();
        strokeBase.current = snapshotLayer(layer.id);
        paintGradient(
          layer.id,
          layer.width,
          layer.height,
          layer.x,
          layer.y,
          start,
          end,
          foreground,
          background,
          toolOptions.gradientMode,
        );
        if (current && current.selection.kind !== "none") {
          restoreOutsideSelection(layer.id, layer.x, layer.y);
        }
        strokeBase.current = null;
        useEditorStore.getState().bump();
        void useEditorStore.getState().pushHistory("Gradient");
      }
    }

    dragMode.current = null;
    dragStart.current = null;
    strokePts.current = [];
    panOrigin.current = null;
    guides.current = [];
    if (!(tool === "lasso" && lassoMode === "polygon" && polyLasso.current.length)) {
      draftPath.current = null;
    } else {
      draftPath.current = [...polyLasso.current];
    }
    paint();
  };

  const onDoubleClick = () => {
    if (tool === "lasso" && lassoMode === "polygon" && polyLasso.current.length > 2) {
      const path = [...polyLasso.current];
      const xs = path.map((p) => p.x);
      const ys = path.map((p) => p.y);
      const incoming = {
        kind: "lasso" as const,
        bounds: {
          x: Math.min(...xs),
          y: Math.min(...ys),
          w: Math.max(...xs) - Math.min(...xs),
          h: Math.max(...ys) - Math.min(...ys),
        },
        path,
        maskDataUrl: null,
      };
      useEditorStore.getState().commitSelection(incoming, selectionCombine.current);
      polyLasso.current = [];
      draftPath.current = null;
      paint();
      return;
    }
    const layer = activeLayer();
    if (layer?.kind === "text" && layer.text) {
      useEditorStore.getState().setActiveDialog({
        kind: "textPrompt",
        x: layer.x,
        y: layer.y,
        layerId: layer.id,
        initial: layer.text.content,
      });
    }
  };

  const onWheel = (e: React.WheelEvent) => {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.08 : 1 / 1.08;
    useEditorStore.getState().setViewport({
      zoom: Math.min(16, Math.max(0.05, viewport.zoom * factor)),
    });
  };

  if (!doc) {
    return (
      <div className="flex flex-1 items-center justify-center bg-pp-deep text-sm text-pp-dim">
        No document open
      </div>
    );
  }

  const cursor =
    spacePan || tool === "hand"
      ? "grab"
      : hoverGuideAxis === "x"
        ? "ew-resize"
        : hoverGuideAxis === "y"
          ? "ns-resize"
          : tool === "move"
            ? moveCursor
            : tool === "shape" || tool === "marquee"
              ? shapeCursor
            : tool === "zoom"
            ? "zoom-in"
            : tool === "text"
              ? "text"
              : "crosshair";

  return (
    <div
      ref={wrapRef}
      className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-pp-deep select-none"
      onWheel={onWheel}
    >
      {view.rulers && (
        <div className="flex h-5 shrink-0 bg-pp-app">
          <button
            type="button"
            onClick={() => useEditorStore.getState().fitTheArea()}
            title="Fit The Area (Ctrl + 0)"
            className="grid size-5 shrink-0 place-items-center border-r border-b border-line font-mono text-[9px] text-pp-dim hover:text-pp-text"
          >
            px
          </button>
          <canvas
            ref={hRulerRef}
            onPointerDown={(e) => startRulerDrag("y", e)}
            title="Drag onto canvas to create a horizontal guide"
            className="h-5 min-w-0 flex-1 cursor-ns-resize touch-none"
          />
        </div>
      )}

      <div className="relative flex min-h-0 min-w-0 flex-1">
        {view.rulers && (
          <canvas
            ref={vRulerRef}
            onPointerDown={(e) => startRulerDrag("x", e)}
            title="Drag onto canvas to create a vertical guide"
            className="h-full w-5 shrink-0 cursor-ew-resize bg-pp-app touch-none"
          />
        )}

        <div className="relative min-h-0 min-w-0 flex-1 overflow-hidden">
          <canvas
            ref={canvasRef}
            className="h-full w-full touch-none"
            style={{ cursor }}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            onPointerLeave={() => {
              cursorDoc.current = null;
              if (view.rulers) paintRulers();
            }}
            onDoubleClick={onDoubleClick}
          />
          {shapeTip && (
            <div
              className="pointer-events-none absolute z-10 px-1.5 py-0.5 font-mono text-xs leading-4 text-white"
              style={{ left: shapeTip.x, top: shapeTip.y, background: "#3a3a3a" }}
            >
              <div>W: {shapeTip.w} px</div>
              <div>H: {shapeTip.h} px</div>
            </div>
          )}
          <div className="pointer-events-none absolute bottom-0 left-0 bg-pp-app/90 px-2 py-0.5 text-[12px] text-pp-text">
            {Math.round(viewport.zoom * 100)}% · {doc.width}×{doc.height}
            {view.patternPreview ? " · Pattern" : ""}
            <LocalSaveNote />
          </div>
        </div>
      </div>
    </div>
  );
}
