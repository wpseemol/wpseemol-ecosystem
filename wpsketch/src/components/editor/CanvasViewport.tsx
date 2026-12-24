"use client";

import { useCallback, useEffect, useRef } from "react";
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
import { useEditorStore } from "@/store/useEditorStore";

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
  | "pen";

export function CanvasViewport() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const dragMode = useRef<DragMode>(null);
  const dragStart = useRef<{ x: number; y: number } | null>(null);
  const strokePts = useRef<{ x: number; y: number }[]>([]);
  const moveOrigin = useRef<{ lx: number; ly: number; mx: number; my: number } | null>(null);
  const antsPhase = useRef(0);
  const panOrigin = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);
  const guides = useRef<{ x?: number; y?: number }[]>([]);
  const draftPath = useRef<{ x: number; y: number }[] | null>(null);
  const polyLasso = useRef<{ x: number; y: number }[]>([]);
  const touches = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ dist: number; midX: number; midY: number; zoom: number; panX: number; panY: number } | null>(null);

  const doc = useEditorStore((s) =>
    s.documents.find((d) => d.id === s.activeDocumentId) ?? null,
  );
  const viewport = useEditorStore((s) => s.viewport);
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

  const paint = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || !doc) return;
    renderDocument(canvas, doc, viewport, {
      guides: guides.current,
      cropBox,
      draftPath: draftPath.current,
      showTransform: tool === "move" && toolOptions.showTransform,
      antsPhase: antsPhase.current,
    });
  }, [doc, viewport, cropBox, tool, toolOptions.showTransform]);

  useEffect(() => {
    paint();
  }, [paint, renderTick]);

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

  useEffect(() => {
    const onResize = () => paint();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [paint]);

  const getDocPoint = (e: React.PointerEvent | PointerEvent) => {
    const canvas = canvasRef.current;
    if (!canvas || !doc) return { x: 0, y: 0 };
    return screenToDoc(e.clientX, e.clientY, canvas.getBoundingClientRect(), doc, viewport);
  };

  const activeLayer = () => {
    if (!doc?.activeLayerId) return null;
    return doc.layers.find((l) => l.id === doc.activeLayerId) ?? null;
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
        // Two fingers: pinch-zoom / pan the view and drop the one-finger tool action.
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
        zoom: Math.min(8, Math.max(0.1, viewport.zoom * factor)),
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
      const content = window.prompt("Text content", "Text");
      if (content != null) {
        useEditorStore.getState().addTextLayer(pt.x, pt.y, content || "Text");
      }
      return;
    }

    if (tool === "clone" && e.altKey) {
      useEditorStore.getState().setCloneSource(pt);
      return;
    }

    if (tool === "move") {
      const layer = activeLayer();
      if (toolOptions.autoSelect) {
        // pick topmost layer under cursor
        for (const l of doc.layers) {
          if (
            l.visible &&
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
        moveOrigin.current = { lx: layer.x, ly: layer.y, mx: pt.x, my: pt.y };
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
          zoom: Math.min(8, Math.max(0.1, start.zoom * (now.dist / start.dist))),
          panX: start.panX + (now.midX - start.midX),
          panY: start.panY + (now.midY - start.midY),
        });
        return;
      }
    }
    if (!doc || !dragMode.current) return;
    const pt = getDocPoint(e);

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
      let nx = moveOrigin.current.lx + (pt.x - moveOrigin.current.mx);
      let ny = moveOrigin.current.ly + (pt.y - moveOrigin.current.my);
      guides.current = [];
      const cx = doc.width / 2;
      const cy = doc.height / 2;
      if (Math.abs(nx + layer.width / 2 - cx) < 6 / viewport.zoom) {
        nx = cx - layer.width / 2;
        guides.current.push({ x: cx });
      }
      if (Math.abs(ny + layer.height / 2 - cy) < 6 / viewport.zoom) {
        ny = cy - layer.height / 2;
        guides.current.push({ y: cy });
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
      // convert path to shape stroke via shape layer polyline approximation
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
    }
  };

  const onWheel = (e: React.WheelEvent) => {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.08 : 1 / 1.08;
    useEditorStore.getState().setViewport({
      zoom: Math.min(8, Math.max(0.1, viewport.zoom * factor)),
    });
  };

  if (!doc) {
    return (
      <div className="flex flex-1 items-center justify-center bg-pp-deep text-sm text-pp-dim">
        No document open
      </div>
    );
  }

  return (
    <div
      ref={wrapRef}
      className="relative min-h-0 min-w-0 flex-1 overflow-hidden bg-pp-deep"
      onWheel={onWheel}
    >
      <canvas
        ref={canvasRef}
        className="h-full w-full touch-none"
        style={{
          cursor:
            spacePan || tool === "hand"
              ? "grab"
              : tool === "zoom"
                ? "zoom-in"
                : tool === "text"
                  ? "text"
                  : "crosshair",
        }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onDoubleClick={onDoubleClick}
      />
      <div className="pointer-events-none absolute bottom-0 left-0 bg-pp-app/90 px-2 py-0.5 text-[12px] text-pp-text">
        {Math.round(viewport.zoom * 100)}% · {doc.width}×{doc.height}
      </div>
    </div>
  );
}
