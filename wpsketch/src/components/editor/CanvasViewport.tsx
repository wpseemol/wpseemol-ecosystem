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
import { blockIds, isLayerShown } from "@/engine/layerTree";
import { useEditorStore } from "@/store/useEditorStore";
import type { EditorDocument, Guide, ViewportState } from "@/types/editor";

type DragMode =
  | null
  | "pan"
  | "brush"
  | "move"
  | "marquee"
  | "lasso"
  | "shape"
  | "gradient"
  | "crop"
  | "clone"
  | "heal"
  | "blur"
  | "pen"
  | "guide";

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
  const moveOrigin = useRef<{
    lx: number;
    ly: number;
    mx: number;
    my: number;
    children?: { id: string; x: number; y: number }[];
  } | null>(null);
  const draggingGuideId = useRef<string | null>(null);
  const rulerGuide = useRef<{ axis: "x" | "y"; pos: number } | null>(null);
  const cursorDoc = useRef<{ x: number; y: number } | null>(null);
  const antsPhase = useRef(0);
  const panOrigin = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);
  const guides = useRef<{ x?: number; y?: number }[]>([]);
  const draftPath = useRef<{ x: number; y: number }[] | null>(null);
  const polyLasso = useRef<{ x: number; y: number }[]>([]);
  const touches = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ dist: number; midX: number; midY: number; zoom: number; panX: number; panY: number } | null>(null);
  const [hoverGuideAxis, setHoverGuideAxis] = useState<"x" | "y" | null>(null);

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
    if (!view.rulers || !doc) return;
    if (hRulerRef.current) {
      paintHorizontalRuler(hRulerRef.current, doc, viewport, cursorDoc.current?.x ?? null);
    }
    if (vRulerRef.current) {
      paintVerticalRuler(vRulerRef.current, doc, viewport, cursorDoc.current?.y ?? null);
    }
  }, [view.rulers, doc, viewport]);

  const paint = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || !doc) return;
    const extras = view.extras;
    renderDocument(canvas, doc, viewport, {
      guides: extras && view.show.smartGuides ? guides.current : undefined,
      userGuides: extras && view.show.guides ? doc.guides : undefined,
      activeGuideId: draggingGuideId.current,
      previewGuide: rulerGuide.current,
      slices: extras && view.show.slices ? doc.slices : undefined,
      cropBox,
      draftPath: draftPath.current,
      showTransform: tool === "move" && toolOptions.showTransform && (!extras || view.show.targetPath),
      showGrid: extras && view.show.grid,
      showLayerEdges: extras && view.show.layerEdges,
      showSelectionEdges: !extras ? false : view.show.selectionEdges,
      patternPreview: view.patternPreview,
      antsPhase: antsPhase.current,
    });
    paintRulers();
  }, [doc, viewport, view, cropBox, tool, toolOptions.showTransform, paintRulers]);

  useEffect(() => {
    paint();
  }, [paint, renderTick]);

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
      if (doc?.selection.kind !== "none") paint();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [doc?.selection.kind, paint]);

  const getDocPoint = (e: { clientX: number; clientY: number }) => {
    const canvas = canvasRef.current;
    if (!canvas || !doc) return { x: 0, y: 0 };
    return screenToDoc(e.clientX, e.clientY, canvas.getBoundingClientRect(), doc, viewport);
  };

  const activeLayer = () => {
    if (!doc?.activeLayerId) return null;
    return doc.layers.find((l) => l.id === doc.activeLayerId) ?? null;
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
    canvas.setPointerCapture(e.pointerId);
    if (e.pointerType === "touch") {
      touches.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (touches.current.size === 2) {
        dragMode.current = null;
        draftPath.current = null;
        pinch.current = { ...pinchState(), zoom: viewport.zoom, panX: viewport.panX, panY: viewport.panY };
        paint();
        return;
      }
      if (touches.current.size > 2 || pinch.current) return;
    }
    const pt = getDocPoint(e);
    dragStart.current = pt;
    strokePts.current = [pt];
    guides.current = [];
    draftPath.current = null;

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
        const bounds = magicWandSelect(
          layer.id,
          layer.x,
          layer.y,
          pt.x,
          pt.y,
          toolOptions.wandTolerance,
        );
        if (bounds) {
          useEditorStore.getState().setSelection({
            kind: "wand",
            bounds,
            path: null,
            maskDataUrl: null,
          });
        }
      }
      return;
    }

    if (tool === "bucket") {
      const layer = activeLayer();
      if (layer?.kind === "raster" && !layer.locked) {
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

      const layer = activeLayer();
      if (toolOptions.autoSelect) {
        for (const l of doc.layers) {
          if (
            isLayerShown(doc.layers, l) &&
            !l.locked &&
            l.kind !== "group" &&
            pt.x >= l.x &&
            pt.x <= l.x + l.width &&
            pt.y >= l.y &&
            pt.y <= l.y + l.height
          ) {
            useEditorStore.getState().setActiveLayer(l.id);
            moveOrigin.current = { lx: l.x, ly: l.y, mx: pt.x, my: pt.y };
            dragMode.current = "move";
            return;
          }
        }
      }
      if (layer && !layer.locked) {
        const children =
          layer.kind === "group"
            ? blockIds(doc.layers, layer.id)
                .slice(1)
                .map((id) => doc.layers.find((l) => l.id === id)!)
                .filter((l) => l.kind !== "group" && !l.locked)
                .map((l) => ({ id: l.id, x: l.x, y: l.y }))
            : undefined;
        moveOrigin.current = { lx: layer.x, ly: layer.y, mx: pt.x, my: pt.y, children };
        dragMode.current = "move";
      }
      return;
    }

    if (tool === "brush" || tool === "eraser") {
      dragMode.current = "brush";
      const layer = activeLayer();
      if (layer?.kind === "raster" && !layer.locked) {
        paintBrushStroke(layer.id, layer.x, layer.y, [pt], {
          size: toolOptions.brushSize,
          hardness: toolOptions.brushHardness,
          opacity: toolOptions.brushOpacity,
          flow: toolOptions.brushFlow,
          color: foreground,
          erase: tool === "eraser",
        });
        useEditorStore.getState().bump();
      }
      return;
    }

    if (tool === "clone" || tool === "heal") {
      dragMode.current = tool === "clone" ? "clone" : "heal";
      return;
    }

    if (tool === "blur" || tool === "sharpen") {
      dragMode.current = "blur";
      return;
    }

    if (tool === "marquee") {
      dragMode.current = "marquee";
      return;
    }

    if (tool === "lasso") {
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

    if (dragMode.current === "move" && moveOrigin.current) {
      const layer = activeLayer();
      if (!layer) return;
      if (moveOrigin.current.children) {
        const dx = pt.x - moveOrigin.current.mx;
        const dy = pt.y - moveOrigin.current.my;
        const { updateLayer } = useEditorStore.getState();
        for (const c of moveOrigin.current.children) updateLayer(c.id, { x: c.x + dx, y: c.y + dy });
        return;
      }
      let nx = moveOrigin.current.lx + (pt.x - moveOrigin.current.mx);
      let ny = moveOrigin.current.ly + (pt.y - moveOrigin.current.my);
      guides.current = [];

      if (view.snap && !e.ctrlKey) {
        const tol = 6 / viewport.zoom;
        const xTargets: { pos: number; smart?: boolean }[] = [];
        const yTargets: { pos: number; smart?: boolean }[] = [];

        if (view.snapTo.docBounds) {
          xTargets.push({ pos: 0, smart: true }, { pos: doc.width / 2, smart: true }, { pos: doc.width, smart: true });
          yTargets.push({ pos: 0, smart: true }, { pos: doc.height / 2, smart: true }, { pos: doc.height, smart: true });
        }
        if (view.snapTo.guides) {
          for (const g of doc.guides ?? []) {
            if (g.axis === "x") xTargets.push({ pos: g.pos });
            else yTargets.push({ pos: g.pos });
          }
        }
        if (view.snapTo.layers) {
          for (const other of doc.layers) {
            if (other.id === layer.id || !isLayerShown(doc.layers, other) || other.kind === "group") continue;
            xTargets.push(
              { pos: other.x, smart: true },
              { pos: other.x + other.width / 2, smart: true },
              { pos: other.x + other.width, smart: true },
            );
            yTargets.push(
              { pos: other.y, smart: true },
              { pos: other.y + other.height / 2, smart: true },
              { pos: other.y + other.height, smart: true },
            );
          }
        }
        if (view.snapTo.slices) {
          for (const s of doc.slices ?? []) {
            xTargets.push({ pos: s.x }, { pos: s.x + s.w });
            yTargets.push({ pos: s.y }, { pos: s.y + s.h });
          }
        }
        if (view.snapTo.grid) {
          const gStep = 16;
          xTargets.push({ pos: Math.round(nx / gStep) * gStep });
          yTargets.push({ pos: Math.round(ny / gStep) * gStep });
        }

        const snapAxis = (
          startVal: number,
          size: number,
          targets: { pos: number; smart?: boolean }[],
        ): { val: number; line?: number } => {
          const anchors = [0, size / 2, size];
          let bestDelta = tol + 1;
          let bestVal = startVal;
          let bestLine: number | undefined;
          for (const a of anchors) {
            const cur = startVal + a;
            for (const t of targets) {
              const d = Math.abs(cur - t.pos);
              if (d <= tol && d < bestDelta) {
                bestDelta = d;
                bestVal = t.pos - a;
                bestLine = t.smart ? t.pos : undefined;
              }
            }
          }
          return { val: bestVal, line: bestLine };
        };

        const sx = snapAxis(nx, layer.width, xTargets);
        const sy = snapAxis(ny, layer.height, yTargets);
        nx = sx.val;
        ny = sy.val;
        if (sx.line != null) guides.current.push({ x: sx.line });
        if (sy.line != null) guides.current.push({ y: sy.line });
      }

      useEditorStore.getState().updateLayer(layer.id, { x: nx, y: ny });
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
        useEditorStore.getState().bump();
      }
      return;
    }

    if (dragMode.current === "marquee" && dragStart.current) {
      const x = Math.min(dragStart.current.x, pt.x);
      const y = Math.min(dragStart.current.y, pt.y);
      const w = Math.abs(pt.x - dragStart.current.x);
      const h = Math.abs(pt.y - dragStart.current.y);
      useEditorStore.getState().setSelection({
        kind: marqueeMode === "ellipse" ? "ellipse" : "rect",
        bounds: { x, y, w, h },
        path: null,
        maskDataUrl: null,
      });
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
      draftPath.current = [dragStart.current, pt];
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
    const end = strokePts.current[strokePts.current.length - 1];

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
    if (mode === "move") {
      void useEditorStore.getState().pushHistory("Move layer");
    }
    if (mode === "brush" || mode === "clone" || mode === "heal" || mode === "blur") {
      void useEditorStore.getState().pushHistory(
        mode === "brush" ? (tool === "eraser" ? "Erase" : "Brush") : mode,
      );
    }
    if (mode === "lasso" && draftPath.current && draftPath.current.length > 2) {
      const path = draftPath.current;
      const xs = path.map((p) => p.x);
      const ys = path.map((p) => p.y);
      useEditorStore.getState().setSelection({
        kind: "lasso",
        bounds: {
          x: Math.min(...xs),
          y: Math.min(...ys),
          w: Math.max(...xs) - Math.min(...xs),
          h: Math.max(...ys) - Math.min(...ys),
        },
        path,
        maskDataUrl: null,
      });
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
      const x = Math.min(start.x, end.x);
      const y = Math.min(start.y, end.y);
      const w = Math.abs(end.x - start.x) || 40;
      const h = Math.abs(end.y - start.y) || 40;
      useEditorStore.getState().addShapeLayer(x, y, w, h);
    }
    if (mode === "gradient" && start && end) {
      const layer = activeLayer();
      if (layer?.kind === "raster" && !layer.locked) {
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
        useEditorStore.getState().bump();
        void useEditorStore.getState().pushHistory("Gradient");
      }
    }

    dragMode.current = null;
    dragStart.current = null;
    strokePts.current = [];
    moveOrigin.current = null;
    panOrigin.current = null;
    guides.current = [];
    draftPath.current = null;
    paint();
  };

  const onDoubleClick = () => {
    if (tool === "lasso" && lassoMode === "polygon" && polyLasso.current.length > 2) {
      const path = [...polyLasso.current];
      const xs = path.map((p) => p.x);
      const ys = path.map((p) => p.y);
      useEditorStore.getState().setSelection({
        kind: "lasso",
        bounds: {
          x: Math.min(...xs),
          y: Math.min(...ys),
          w: Math.max(...xs) - Math.min(...xs),
          h: Math.max(...ys) - Math.min(...ys),
        },
        path,
        maskDataUrl: null,
      });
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
          <div className="pointer-events-none absolute bottom-0 left-0 bg-pp-app/90 px-2 py-0.5 text-[12px] text-pp-text">
            {Math.round(viewport.zoom * 100)}% · {doc.width}×{doc.height}
            {view.patternPreview ? " · Pattern" : ""}
          </div>
        </div>
      </div>
    </div>
  );
}
