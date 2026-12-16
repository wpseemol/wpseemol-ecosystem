"use client";

import { create } from "zustand";
import {
  cloneLayerCanvas,
  deleteLayerCanvas,
  ensureLayerCanvas,
  fillLayer,
  hydrateLayerFromDataUrl,
  layerToDataUrl,
} from "@/engine/layerCanvas";
import * as filters from "@/engine/filters";
import { uid } from "@/lib/id";
import type {
  BlendMode,
  DocumentBackground,
  EditorDocument,
  EditorScreen,
  HistoryEntry,
  HubNav,
  Layer,
  LayerEffect,
  SelectionState,
  TemplateCard,
  ToolId,
  ToolOptions,
  ViewportState,
} from "@/types/editor";

const MAX_HISTORY = 40;

const defaultTools: ToolOptions = {
  brushSize: 24,
  brushHardness: 80,
  brushOpacity: 100,
  brushFlow: 100,
  autoSelect: true,
  showTransform: true,
  shapeType: "rect",
  shapeFill: "#1b63ff",
  shapeStroke: "#0a1020",
  shapeStrokeWidth: 2,
  shapeCornerRadius: 0,
  fontFamily: "Manrope, sans-serif",
  fontSize: 48,
  fontBold: false,
  fontItalic: false,
  textAlign: "left",
  textColor: "#0a1020",
  gradientMode: "linear",
  fillTolerance: 32,
  wandTolerance: 32,
  cropAspect: "free",
};

const emptySelection = (): SelectionState => ({
  kind: "none",
  bounds: null,
  path: null,
  maskDataUrl: null,
});

function makeBackgroundLayer(
  width: number,
  height: number,
  bg: DocumentBackground,
): Layer {
  const id = uid("layer");
  const color =
    bg.mode === "transparent"
      ? null
      : bg.mode === "white"
        ? "#ffffff"
        : bg.mode === "black"
          ? "#000000"
          : bg.color;
  fillLayer(id, width, height, color);
  return {
    id,
    name: "Background",
    kind: "raster",
    visible: true,
    locked: false,
    opacity: 100,
    blendMode: "normal",
    x: 0,
    y: 0,
    width,
    height,
    rotation: 0,
    parentId: null,
    effects: {},
  };
}

function createBlankDocument(input: {
  name: string;
  width: number;
  height: number;
  dpi: number;
  background: DocumentBackground;
}): EditorDocument {
  const bgLayer = makeBackgroundLayer(input.width, input.height, input.background);
  return {
    id: uid("doc"),
    name: input.name,
    width: input.width,
    height: input.height,
    dpi: input.dpi,
    colorMode: "RGB",
    background: input.background,
    layers: [bgLayer],
    activeLayerId: bgLayer.id,
    selection: emptySelection(),
    dirty: false,
  };
}

async function snapshotDocument(doc: EditorDocument): Promise<string> {
  const layers = await Promise.all(
    doc.layers.map(async (layer) => {
      if (layer.kind === "raster" || layer.kind === "adjustment") {
        const dataUrl = layerToDataUrl(layer.id);
        return { ...layer, imageDataUrl: dataUrl };
      }
      return { ...layer, imageDataUrl: null };
    }),
  );
  return JSON.stringify({ ...doc, layers });
}

async function restoreSnapshot(raw: string): Promise<EditorDocument> {
  const doc = JSON.parse(raw) as EditorDocument;
  for (const layer of doc.layers) {
    if (layer.imageDataUrl && (layer.kind === "raster" || layer.kind === "adjustment")) {
      await hydrateLayerFromDataUrl(
        layer.id,
        layer.imageDataUrl,
        layer.width,
        layer.height,
      );
    } else if (layer.kind === "raster") {
      ensureLayerCanvas(layer.id, layer.width, layer.height);
    }
  }
  return {
    ...doc,
    layers: doc.layers.map((layer) => ({
      ...layer,
      imageDataUrl: null,
    })),
  };
}

type EditorState = {
  screen: EditorScreen;
  hubNav: HubNav;
  documents: EditorDocument[];
  activeDocumentId: string | null;
  tool: ToolId;
  toolOptions: ToolOptions;
  foreground: string;
  background: string;
  viewport: ViewportState;
  history: HistoryEntry[];
  historyIndex: number;
  renderTick: number;
  newProjectOpen: boolean;
  exportOpen: boolean;
  adCollapsed: boolean;
  panelsCollapsed: { history: boolean; swatches: boolean; adjustments: boolean; layers: boolean };
  clipboard: { kind: "layer"; layer: Layer; dataUrl: string | null } | null;
  cloneSource: { x: number; y: number } | null;
  cropBox: { x: number; y: number; w: number; h: number } | null;
  marqueeMode: "rect" | "ellipse";
  lassoMode: "free" | "polygon";
  spacePan: boolean;

  bump: () => void;
  setScreen: (s: EditorScreen) => void;
  setHubNav: (n: HubNav) => void;
  setTool: (t: ToolId) => void;
  setToolOptions: ( partial: Partial<ToolOptions>) => void;
  setForeground: (c: string) => void;
  setBackground: (c: string) => void;
  swapColors: () => void;
  resetColors: () => void;
  setViewport: (v: Partial<ViewportState>) => void;
  setNewProjectOpen: (v: boolean) => void;
  setExportOpen: (v: boolean) => void;
  setAdCollapsed: (v: boolean) => void;
  togglePanel: (key: keyof EditorState["panelsCollapsed"]) => void;
  setMarqueeMode: (m: "rect" | "ellipse") => void;
  setLassoMode: (m: "free" | "polygon") => void;
  setSpacePan: (v: boolean) => void;
  setCloneSource: (p: { x: number; y: number } | null) => void;
  setCropBox: (b: { x: number; y: number; w: number; h: number } | null) => void;

  activeDocument: () => EditorDocument | null;
  createDocument: (input: {
    name: string;
    width: number;
    height: number;
    dpi: number;
    background: DocumentBackground;
  }) => void;
  openTemplate: (tpl: TemplateCard) => void;
  openImageFile: (file: File) => Promise<void>;
  openProjectJson: (file: File) => Promise<void>;
  closeDocument: (id: string) => void;
  setActiveDocument: (id: string) => void;
  updateActiveDocument: (fn: (doc: EditorDocument) => EditorDocument) => void;
  pushHistory: (label: string) => Promise<void>;
  undo: () => Promise<void>;
  redo: () => Promise<void>;
  jumpHistory: (index: number) => Promise<void>;

  addRasterLayer: (name?: string) => void;
  addTextLayer: (x: number, y: number, content?: string) => void;
  addShapeLayer: (x: number, y: number, w: number, h: number) => void;
  addGroup: () => void;
  duplicateLayer: (id?: string) => void;
  deleteLayer: (id?: string) => void;
  reorderLayers: (from: number, to: number) => void;
  updateLayer: (id: string, patch: Partial<Layer>) => void;
  setLayerVisibility: (id: string, visible: boolean) => void;
  setLayerLock: (id: string, locked: boolean) => void;
  setLayerOpacity: (id: string, opacity: number) => void;
  setBlendMode: (id: string, mode: BlendMode) => void;
  setLayerEffects: (id: string, effects: LayerEffect) => void;
  setActiveLayer: (id: string) => void;
  alignActiveLayer: (edge: "left" | "center" | "right" | "top" | "middle" | "bottom") => void;

  setSelection: (sel: SelectionState) => void;
  clearSelection: () => void;
  deleteSelectionPixels: () => void;

  applyFilter: (
    name:
      | "brightness"
      | "contrast"
      | "hue"
      | "saturation"
      | "blur"
      | "sharpen"
      | "grayscale"
      | "invert"
      | "sepia"
      | "vignette",
    value?: number,
  ) => Promise<void>;

  copyLayer: () => void;
  pasteLayer: () => void;
  renameDocument: (name: string) => void;
};

function getActive(state: EditorState): EditorDocument | null {
  return state.documents.find((d) => d.id === state.activeDocumentId) ?? null;
}

function patchActive(
  state: EditorState,
  fn: (doc: EditorDocument) => EditorDocument,
): Partial<EditorState> {
  const id = state.activeDocumentId;
  if (!id) return {};
  return {
    documents: state.documents.map((d) => (d.id === id ? fn(d) : d)),
    renderTick: state.renderTick + 1,
  };
}

export const useEditorStore = create<EditorState>((set, get) => ({
  screen: "hub",
  hubNav: "home",
  documents: [],
  activeDocumentId: null,
  tool: "move",
  toolOptions: defaultTools,
  foreground: "#000000",
  background: "#ffffff",
  viewport: { zoom: 1, panX: 0, panY: 0 },
  history: [],
  historyIndex: -1,
  renderTick: 0,
  newProjectOpen: false,
  exportOpen: false,
  adCollapsed: false,
  panelsCollapsed: {
    history: false,
    swatches: false,
    adjustments: false,
    layers: false,
  },
  clipboard: null,
  cloneSource: null,
  cropBox: null,
  marqueeMode: "rect",
  lassoMode: "free",
  spacePan: false,

  bump: () => set((s) => ({ renderTick: s.renderTick + 1 })),
  setScreen: (screen) => set({ screen }),
  setHubNav: (hubNav) => set({ hubNav }),
  setTool: (tool) => set({ tool }),
  setToolOptions: (partial) =>
    set((s) => ({ toolOptions: { ...s.toolOptions, ...partial } })),
  setForeground: (foreground) => set({ foreground }),
  setBackground: (background) => set({ background }),
  swapColors: () =>
    set((s) => ({ foreground: s.background, background: s.foreground })),
  resetColors: () => set({ foreground: "#000000", background: "#ffffff" }),
  setViewport: (v) => set((s) => ({ viewport: { ...s.viewport, ...v } })),
  setNewProjectOpen: (newProjectOpen) => set({ newProjectOpen }),
  setExportOpen: (exportOpen) => set({ exportOpen }),
  setAdCollapsed: (adCollapsed) => {
    try {
      sessionStorage.setItem("ops-ads-collapsed", adCollapsed ? "1" : "0");
    } catch {
      // ignore
    }
    set({ adCollapsed });
  },
  togglePanel: (key) =>
    set((s) => ({
      panelsCollapsed: {
        ...s.panelsCollapsed,
        [key]: !s.panelsCollapsed[key],
      },
    })),
  setMarqueeMode: (marqueeMode) => set({ marqueeMode }),
  setLassoMode: (lassoMode) => set({ lassoMode }),
  setSpacePan: (spacePan) => set({ spacePan }),
  setCloneSource: (cloneSource) => set({ cloneSource }),
  setCropBox: (cropBox) => set({ cropBox }),

  activeDocument: () => getActive(get()),

  createDocument: (input) => {
    const doc = createBlankDocument(input);
    set((s) => ({
      documents: [...s.documents, doc],
      activeDocumentId: doc.id,
      screen: "editor",
      newProjectOpen: false,
      history: [],
      historyIndex: -1,
      viewport: { zoom: fitZoom(doc.width, doc.height), panX: 0, panY: 0 },
      renderTick: s.renderTick + 1,
    }));
    void get().pushHistory("New document");
  },

  openTemplate: (tpl) => {
    const bg: DocumentBackground = {
      mode: "white",
      color: "#ffffff",
    };
    const bgLayer = makeBackgroundLayer(tpl.width, tpl.height, bg);
    const layers: Layer[] = [
      bgLayer,
      ...tpl.layers.map((l) => ({
        ...l,
        id: uid("layer"),
        effects: l.effects ?? {},
      })),
    ];
    const doc: EditorDocument = {
      id: uid("doc"),
      name: tpl.title,
      width: tpl.width,
      height: tpl.height,
      dpi: 72,
      colorMode: "RGB",
      background: bg,
      layers,
      activeLayerId: layers[layers.length - 1]?.id ?? bgLayer.id,
      selection: emptySelection(),
      dirty: false,
    };
    set((s) => ({
      documents: [...s.documents, doc],
      activeDocumentId: doc.id,
      screen: "editor",
      newProjectOpen: false,
      history: [],
      historyIndex: -1,
      viewport: { zoom: fitZoom(doc.width, doc.height), panX: 0, panY: 0 },
      renderTick: s.renderTick + 1,
    }));
    void get().pushHistory("Open template");
  },

  openImageFile: async (file) => {
    const url = URL.createObjectURL(file);
    try {
      const img = await loadImage(url);
      const bg: DocumentBackground = { mode: "transparent", color: "#ffffff" };
      const layerId = uid("layer");
      const canvas = ensureLayerCanvas(layerId, img.width, img.height);
      canvas.getContext("2d")?.drawImage(img, 0, 0);
      const layer: Layer = {
        id: layerId,
        name: file.name.replace(/\.[^.]+$/, "") || "Image",
        kind: "raster",
        visible: true,
        locked: false,
        opacity: 100,
        blendMode: "normal",
        x: 0,
        y: 0,
        width: img.width,
        height: img.height,
        rotation: 0,
        parentId: null,
        effects: {},
      };
      const doc: EditorDocument = {
        id: uid("doc"),
        name: file.name,
        width: img.width,
        height: img.height,
        dpi: 72,
        colorMode: "RGB",
        background: bg,
        layers: [layer],
        activeLayerId: layer.id,
        selection: emptySelection(),
        dirty: false,
      };
      set((s) => ({
        documents: [...s.documents, doc],
        activeDocumentId: doc.id,
        screen: "editor",
        history: [],
        historyIndex: -1,
        viewport: { zoom: fitZoom(doc.width, doc.height), panX: 0, panY: 0 },
        renderTick: s.renderTick + 1,
      }));
      await get().pushHistory("Open image");
    } finally {
      URL.revokeObjectURL(url);
    }
  },

  openProjectJson: async (file) => {
    const text = await file.text();
    const parsed = JSON.parse(text) as EditorDocument & { version?: number };
    const doc = await restoreSnapshot(JSON.stringify(parsed));
    doc.id = uid("doc");
    doc.name = parsed.name || file.name;
    set((s) => ({
      documents: [...s.documents, doc],
      activeDocumentId: doc.id,
      screen: "editor",
      history: [],
      historyIndex: -1,
      viewport: { zoom: fitZoom(doc.width, doc.height), panX: 0, panY: 0 },
      renderTick: s.renderTick + 1,
    }));
    await get().pushHistory("Open project");
  },

  closeDocument: (id) => {
    const state = get();
    const doc = state.documents.find((d) => d.id === id);
    doc?.layers.forEach((l) => deleteLayerCanvas(l.id));
    const documents = state.documents.filter((d) => d.id !== id);
    const activeDocumentId =
      state.activeDocumentId === id
        ? documents[documents.length - 1]?.id ?? null
        : state.activeDocumentId;
    set({
      documents,
      activeDocumentId,
      screen: documents.length ? "editor" : "hub",
      history: [],
      historyIndex: -1,
      renderTick: state.renderTick + 1,
    });
  },

  setActiveDocument: (id) =>
    set((s) => ({
      activeDocumentId: id,
      history: [],
      historyIndex: -1,
      renderTick: s.renderTick + 1,
    })),

  updateActiveDocument: (fn) => set((s) => patchActive(s, fn)),

  pushHistory: async (label) => {
    const doc = getActive(get());
    if (!doc) return;
    const snap = await snapshotDocument(doc);
    set((s) => {
      const trimmed = s.history.slice(0, s.historyIndex + 1);
      const entry: HistoryEntry = {
        id: uid("hist"),
        label,
        at: Date.now(),
        snapshot: snap,
      };
      const history = [...trimmed, entry].slice(-MAX_HISTORY);
      return { history, historyIndex: history.length - 1 };
    });
  },

  undo: async () => {
    const { history, historyIndex } = get();
    if (historyIndex <= 0) return;
    const next = historyIndex - 1;
    const doc = await restoreSnapshot(history[next].snapshot);
    set((s) => ({
      ...patchActive(s, () => doc),
      historyIndex: next,
    }));
  },

  redo: async () => {
    const { history, historyIndex } = get();
    if (historyIndex >= history.length - 1) return;
    const next = historyIndex + 1;
    const doc = await restoreSnapshot(history[next].snapshot);
    set((s) => ({
      ...patchActive(s, () => doc),
      historyIndex: next,
    }));
  },

  jumpHistory: async (index) => {
    const { history } = get();
    if (index < 0 || index >= history.length) return;
    const doc = await restoreSnapshot(history[index].snapshot);
    set((s) => ({
      ...patchActive(s, () => doc),
      historyIndex: index,
    }));
  },

  addRasterLayer: (name) => {
    const doc = getActive(get());
    if (!doc) return;
    const id = uid("layer");
    ensureLayerCanvas(id, doc.width, doc.height);
    const layer: Layer = {
      id,
      name: name ?? `Layer ${doc.layers.length}`,
      kind: "raster",
      visible: true,
      locked: false,
      opacity: 100,
      blendMode: "normal",
      x: 0,
      y: 0,
      width: doc.width,
      height: doc.height,
      rotation: 0,
      parentId: null,
      effects: {},
    };
    set((s) =>
      patchActive(s, (d) => ({
        ...d,
        layers: [layer, ...d.layers],
        activeLayerId: id,
        dirty: true,
      })),
    );
    void get().pushHistory("Add layer");
  },

  addTextLayer: (x, y, content = "Text") => {
    const opts = get().toolOptions;
    const layer: Layer = {
      id: uid("layer"),
      name: "Text",
      kind: "text",
      visible: true,
      locked: false,
      opacity: 100,
      blendMode: "normal",
      x,
      y,
      width: 400,
      height: opts.fontSize * 1.5,
      rotation: 0,
      parentId: null,
      effects: {},
      text: {
        content,
        fontFamily: opts.fontFamily,
        fontSize: opts.fontSize,
        bold: opts.fontBold,
        italic: opts.fontItalic,
        align: opts.textAlign,
        color: opts.textColor,
      },
    };
    set((s) =>
      patchActive(s, (d) => ({
        ...d,
        layers: [layer, ...d.layers],
        activeLayerId: layer.id,
        dirty: true,
      })),
    );
    void get().pushHistory("Add text");
  },

  addShapeLayer: (x, y, w, h) => {
    const opts = get().toolOptions;
    const layer: Layer = {
      id: uid("layer"),
      name: "Shape",
      kind: "shape",
      visible: true,
      locked: false,
      opacity: 100,
      blendMode: "normal",
      x,
      y,
      width: Math.max(1, w),
      height: Math.max(1, h),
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
    set((s) =>
      patchActive(s, (d) => ({
        ...d,
        layers: [layer, ...d.layers],
        activeLayerId: layer.id,
        dirty: true,
      })),
    );
    void get().pushHistory("Add shape");
  },

  addGroup: () => {
    const layer: Layer = {
      id: uid("group"),
      name: "Group",
      kind: "group",
      visible: true,
      locked: false,
      opacity: 100,
      blendMode: "normal",
      x: 0,
      y: 0,
      width: 0,
      height: 0,
      rotation: 0,
      parentId: null,
      effects: {},
    };
    set((s) =>
      patchActive(s, (d) => ({
        ...d,
        layers: [layer, ...d.layers],
        activeLayerId: layer.id,
        dirty: true,
      })),
    );
    void get().pushHistory("Add group");
  },

  duplicateLayer: (id) => {
    const doc = getActive(get());
    if (!doc) return;
    const sourceId = id ?? doc.activeLayerId;
    const source = doc.layers.find((l) => l.id === sourceId);
    if (!source) return;
    const newId = uid("layer");
    if (source.kind === "raster") cloneLayerCanvas(source.id, newId);
    const copy: Layer = { ...source, id: newId, name: `${source.name} copy` };
    set((s) =>
      patchActive(s, (d) => {
        const idx = d.layers.findIndex((l) => l.id === source.id);
        const layers = [...d.layers];
        layers.splice(idx, 0, copy);
        return { ...d, layers, activeLayerId: newId, dirty: true };
      }),
    );
    void get().pushHistory("Duplicate layer");
  },

  deleteLayer: (id) => {
    const doc = getActive(get());
    if (!doc || doc.layers.length <= 1) return;
    const target = id ?? doc.activeLayerId;
    if (!target) return;
    deleteLayerCanvas(target);
    set((s) =>
      patchActive(s, (d) => {
        const layers = d.layers.filter((l) => l.id !== target);
        return {
          ...d,
          layers,
          activeLayerId: layers[0]?.id ?? null,
          dirty: true,
        };
      }),
    );
    void get().pushHistory("Delete layer");
  },

  reorderLayers: (from, to) => {
    set((s) =>
      patchActive(s, (d) => {
        const layers = [...d.layers];
        const [item] = layers.splice(from, 1);
        layers.splice(to, 0, item);
        return { ...d, layers, dirty: true };
      }),
    );
    void get().pushHistory("Reorder layers");
  },

  updateLayer: (id, patch) => {
    set((s) =>
      patchActive(s, (d) => ({
        ...d,
        layers: d.layers.map((l) => (l.id === id ? { ...l, ...patch } : l)),
        dirty: true,
      })),
    );
  },

  setLayerVisibility: (id, visible) => get().updateLayer(id, { visible }),
  setLayerLock: (id, locked) => get().updateLayer(id, { locked }),
  setLayerOpacity: (id, opacity) => get().updateLayer(id, { opacity }),
  setBlendMode: (id, mode) => get().updateLayer(id, { blendMode: mode }),
  setLayerEffects: (id, effects) => get().updateLayer(id, { effects }),
  setActiveLayer: (id) =>
    set((s) => patchActive(s, (d) => ({ ...d, activeLayerId: id }))),

  alignActiveLayer: (edge) => {
    const doc = getActive(get());
    if (!doc?.activeLayerId) return;
    const layer = doc.layers.find((l) => l.id === doc.activeLayerId);
    if (!layer) return;
    const patch: Partial<Layer> = {};
    if (edge === "left") patch.x = 0;
    if (edge === "center") patch.x = (doc.width - layer.width) / 2;
    if (edge === "right") patch.x = doc.width - layer.width;
    if (edge === "top") patch.y = 0;
    if (edge === "middle") patch.y = (doc.height - layer.height) / 2;
    if (edge === "bottom") patch.y = doc.height - layer.height;
    get().updateLayer(layer.id, patch);
    void get().pushHistory(`Align ${edge}`);
  },

  setSelection: (selection) =>
    set((s) => patchActive(s, (d) => ({ ...d, selection }))),
  clearSelection: () => get().setSelection(emptySelection()),

  deleteSelectionPixels: () => {
    const doc = getActive(get());
    if (!doc?.activeLayerId || !doc.selection.bounds) return;
    const layer = doc.layers.find((l) => l.id === doc.activeLayerId);
    if (!layer || layer.kind !== "raster" || layer.locked) return;
    const canvas = ensureLayerCanvas(layer.id, layer.width, layer.height);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const b = doc.selection.bounds;
    const lx = b.x - layer.x;
    const ly = b.y - layer.y;
    ctx.save();
    ctx.globalCompositeOperation = "destination-out";
    if (doc.selection.kind === "ellipse") {
      ctx.beginPath();
      ctx.ellipse(lx + b.w / 2, ly + b.h / 2, Math.abs(b.w) / 2, Math.abs(b.h) / 2, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillRect(lx, ly, b.w, b.h);
    }
    ctx.restore();
    get().clearSelection();
    get().bump();
    void get().pushHistory("Delete selection");
  },

  applyFilter: async (name, value = 0) => {
    const doc = getActive(get());
    if (!doc?.activeLayerId) return;
    const layer = doc.layers.find((l) => l.id === doc.activeLayerId);
    if (!layer || layer.kind !== "raster") return;
    switch (name) {
      case "brightness":
        filters.brightnessContrast(layer.id, value, 0);
        break;
      case "contrast":
        filters.brightnessContrast(layer.id, 0, value);
        break;
      case "hue":
        filters.hueSaturation(layer.id, value, 0);
        break;
      case "saturation":
        filters.hueSaturation(layer.id, 0, value);
        break;
      case "blur":
        filters.gaussianBlur(layer.id, Math.max(1, value || 4));
        break;
      case "sharpen":
        filters.sharpen(layer.id, value || 1);
        break;
      case "grayscale":
        filters.grayscale(layer.id);
        break;
      case "invert":
        filters.invert(layer.id);
        break;
      case "sepia":
        filters.sepia(layer.id);
        break;
      case "vignette":
        filters.vignette(layer.id, value || 0.55);
        break;
    }
    get().bump();
    await get().pushHistory(`Filter: ${name}`);
  },

  copyLayer: () => {
    const doc = getActive(get());
    if (!doc?.activeLayerId) return;
    const layer = doc.layers.find((l) => l.id === doc.activeLayerId);
    if (!layer) return;
    set({
      clipboard: {
        kind: "layer",
        layer: structuredClone(layer),
        dataUrl: layer.kind === "raster" ? layerToDataUrl(layer.id) : null,
      },
    });
  },

  pasteLayer: () => {
    const clip = get().clipboard;
    if (!clip) return;
    const newId = uid("layer");
    if (clip.dataUrl) {
      void hydrateLayerFromDataUrl(
        newId,
        clip.dataUrl,
        clip.layer.width,
        clip.layer.height,
      ).then(() => get().bump());
    }
    const layer: Layer = {
      ...clip.layer,
      id: newId,
      name: `${clip.layer.name} copy`,
      x: clip.layer.x + 20,
      y: clip.layer.y + 20,
    };
    set((s) =>
      patchActive(s, (d) => ({
        ...d,
        layers: [layer, ...d.layers],
        activeLayerId: newId,
        dirty: true,
      })),
    );
    void get().pushHistory("Paste layer");
  },

  renameDocument: (name) =>
    set((s) => patchActive(s, (d) => ({ ...d, name, dirty: true }))),
}));

function fitZoom(w: number, h: number) {
  if (typeof window === "undefined") return 0.5;
  const availW = Math.max(320, window.innerWidth - 560);
  const availH = Math.max(240, window.innerHeight - 160);
  return Math.min(1, Math.min(availW / w, availH / h) * 0.9);
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Image load failed"));
    img.src = src;
  });
}
