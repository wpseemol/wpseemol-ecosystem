"use client";

import { useRef, useSyncExternalStore } from "react";
import { editorPatched, store } from "@/store";
import type { EditorData } from "@/store/editor-initial";
import { drawLayer, flattenDocument } from "@/engine/canvasRenderer";
import {
  cloneLayerCanvas,
  deleteLayerCanvas,
  ensureLayerCanvas,
  fillLayer,
  getLayerCanvas,
  hydrateLayerFromDataUrl,
  layerToDataUrl,
  setLayerCanvas,
} from "@/engine/layerCanvas";
import * as filters from "@/engine/filters";
import { setBoundsTick } from "@/engine/move/contentBounds";
import { applyFeather, canvasFromSelection, combineSelections, hardenSelection, morphSelection } from "@/engine/selectionMask";
import { writeToolPrefs } from "@/lib/tool-prefs";
import {
  blockEnd,
  blockIds,
  type DropPosition,
  insertAboveActive,
  moveBlock,
  moveBlocks,
  rangeIds,
  selectedLayerIds,
  siblings,
  topLevelIds,
} from "@/engine/layerTree";
import type { ExportFormat } from "@/lib/exportDocument";
import { uid } from "@/lib/id";
import type {
  ActiveDialog,
  BlendMode,
  DocumentBackground,
  EditorDocument,
  EditorScreen,
  FilterName,
  Guide,
  HistoryEntry,
  HubNav,
  Layer,
  LayerEffect,
  RightFlyout,
  SelectionMode,
  SelectionState,
  Slice,
  SnapToOptions,
  TemplateCard,
  ToolId,
  ToolOptions,
  ViewportState,
  ViewSettings,
  ViewShowOptions,
} from "@/types/editor";

const MAX_HISTORY = 40;

const defaultTools: ToolOptions = {
  brushSize: 24,
  brushHardness: 80,
  brushOpacity: 100,
  brushFlow: 100,
  autoSelect: true,
  autoSelectMode: "layer",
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
  selectionMode: "new",
  feather: 0,
  antiAlias: true,
  marqueeStyle: "free",
  marqueeWidth: 64,
  marqueeHeight: 64,
};

const defaultView: ViewSettings = {
  extras: true,
  show: {
    layerEdges: false,
    selectionEdges: true,
    targetPath: true,
    guides: true,
    grid: false,
    smartGuides: true,
    slices: true,
  },
  rulers: false,
  snap: true,
  snapTo: {
    guides: true,
    grid: false,
    layers: true,
    docBounds: true,
    slices: true,
  },
  lockGuides: false,
  patternPreview: false,
  screenMode: "standard",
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
    guides: [],
    slices: [],
    dirty: false,
  };
}

/** Pixel buffers are copied immediately so a later undo cannot snapshot the wrong frame. */
function snapshotDocument(doc: EditorDocument): string {
  const layers = doc.layers.map((layer) => {
    if (layer.kind === "raster" || layer.kind === "adjustment") {
      return { ...layer, imageDataUrl: layerToDataUrl(layer.id) };
    }
    return { ...layer, imageDataUrl: null };
  });
  return JSON.stringify({ ...doc, layers });
}

/** Undo / redo / push share one queue so a fast Ctrl+Z cannot land before the step it should reverse. */
let historyEpoch = 0;
let historyChain: Promise<void> = Promise.resolve();

function bumpHistoryEpoch() {
  historyEpoch += 1;
}

function enqueueHistory(task: (epoch: number) => Promise<void>): Promise<void> {
  const epoch = historyEpoch;
  const run = historyChain.then(() => task(epoch));
  historyChain = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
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
    guides: doc.guides ?? [],
    slices: doc.slices ?? [],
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
  view: ViewSettings;
  foreground: string;
  background: string;
  viewport: ViewportState;
  viewportBox: { width: number; height: number };
  viewportMeasured: boolean;
  history: HistoryEntry[];
  historyIndex: number;
  renderTick: number;
  newProjectOpen: boolean;
  exportOpen: boolean;
  exportFormat: ExportFormat;
  cloudDialog: "open" | "save" | null;
  activeDialog: ActiveDialog;
  adCollapsed: boolean;
  panelsCollapsed: { history: boolean; swatches: boolean; adjustments: boolean; layers: boolean };
  activeFlyout: RightFlyout | null;
  topTab: "history" | "swatches";
  layerTab: "layers" | "channels" | "paths";
  panelsHidden: boolean;
  sessionReady: boolean;
  clipboard: { kind: "layer"; layer: Layer; dataUrl: string | null } | null;
  lastSelection: SelectionState | null;
  lastFilter: { name: FilterName; value?: number } | null;
  cloneSource: { x: number; y: number } | null;
  cropBox: { x: number; y: number; w: number; h: number } | null;
  marqueeMode: "rect" | "ellipse";
  lassoMode: "free" | "polygon";
  spacePan: boolean;
  /** Live marquee size while a selection is dragged. The committed selection is unchanged until release. */
  selectionDraft: { w: number; h: number } | null;

  bump: () => void;
  setSessionReady: (ready: boolean) => void;
  setScreen: (s: EditorScreen) => void;
  setHubNav: (n: HubNav) => void;
  setTool: (t: ToolId) => void;
  setToolOptions: (partial: Partial<ToolOptions>) => void;
  setForeground: (c: string) => void;
  setBackground: (c: string) => void;
  swapColors: () => void;
  resetColors: () => void;
  setViewport: (v: Partial<ViewportState>) => void;
  setViewportBox: (box: { width: number; height: number }) => void;
  zoomIn: () => void;
  zoomOut: () => void;
  fitTheArea: () => void;
  pixelToPixel: () => void;

  setView: (patch: Partial<ViewSettings>) => void;
  toggleExtras: () => void;
  toggleShow: (key: keyof ViewShowOptions) => void;
  setAllShow: (enabled: boolean) => void;
  toggleRulers: () => void;
  toggleSnap: () => void;
  toggleSnapTo: (key: keyof SnapToOptions) => void;
  toggleLockGuides: () => void;
  togglePatternPreview: () => void;
  setScreenMode: (mode: ViewSettings["screenMode"]) => void;

  setNewProjectOpen: (v: boolean) => void;
  setExportOpen: (v: boolean) => void;
  openExportAs: (format?: ExportFormat) => void;
  setCloudDialog: (v: "open" | "save" | null) => void;
  setActiveDialog: (d: ActiveDialog) => void;
  setAdCollapsed: (v: boolean) => void;
  togglePanel: (key: keyof EditorState["panelsCollapsed"]) => void;
  setActiveFlyout: (f: RightFlyout | null) => void;
  setTopTab: (t: "history" | "swatches") => void;
  setLayerTab: (t: "layers" | "channels" | "paths") => void;
  setPanelsHidden: (v: boolean) => void;
  resetPanels: () => void;
  ensureEditorOpen: () => void;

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
  placeImageFile: (file: File) => Promise<void>;
  openProjectJson: (file: File) => Promise<void>;
  openProjectText: (text: string, opts?: { name?: string; cloudId?: string | null }) => Promise<void>;
  setDocumentCloud: (docId: string, cloudId: string, name: string) => void;
  closeDocument: (id: string) => void;
  closeAllDocuments: () => void;
  setActiveDocument: (id: string) => void;
  updateActiveDocument: (fn: (doc: EditorDocument) => EditorDocument) => void;
  pushHistory: (label: string) => Promise<void>;
  undo: () => Promise<void>;
  redo: () => Promise<void>;
  jumpHistory: (index: number) => Promise<void>;

  addGuide: (axis: "x" | "y", pos: number) => void;
  addGuides: (items: { axis: "x" | "y"; pos: number }[], replace?: boolean) => void;
  updateGuide: (id: string, pos: number) => void;
  removeGuide: (id: string) => void;
  clearGuides: () => void;
  guidesFromActiveLayer: () => void;
  slicesFromGuides: () => void;
  sliceFromActiveLayer: () => void;
  clearSlices: () => void;

  addRasterLayer: (name?: string) => void;
  addTextLayer: (x: number, y: number, content?: string) => void;
  addShapeLayer: (x: number, y: number, w: number, h: number) => void;
  addGroup: () => void;
  duplicateLayer: (id?: string) => void;
  deleteLayer: (id?: string) => void;
  reorderLayers: (from: number, to: number) => void;
  /** Drag & drop in the Layers panel; a group moves with its children, a picked row moves every picked layer. */
  moveLayer: (id: string, targetId: string, pos: DropPosition) => void;
  /** Wraps a layer, or every picked layer when no id is given, in a new group (Ctrl+G). */
  groupLayer: (id?: string) => void;
  /** Layers panel click: plain = only this one, Ctrl = add / remove, Shift = range from the active layer. */
  selectLayer: (id: string, mode: "single" | "toggle" | "range") => void;
  toggleGroupCollapsed: (id: string) => void;
  arrangeLayer: (dir: "front" | "forward" | "backward" | "back") => void;
  mergeDown: () => void;
  flattenImage: () => void;
  updateLayer: (id: string, patch: Partial<Layer>) => void;
  /** Several layers in one update (drags, nudges) */
  updateLayers: (patches: Record<string, Partial<Layer>>) => void;
  setLayerVisibility: (id: string, visible: boolean) => void;
  setLayerLock: (id: string, locked: boolean) => void;
  setLayerOpacity: (id: string, opacity: number) => void;
  setBlendMode: (id: string, mode: BlendMode) => void;
  setLayerEffects: (id: string, effects: LayerEffect) => void;
  setActiveLayer: (id: string) => void;
  alignActiveLayer: (edge: "left" | "center" | "right" | "top" | "middle" | "bottom") => void;
  fillActiveLayer: (color: string) => void;
  rotateLayer: (deg: number) => void;
  flipLayer: (dir: "h" | "v") => void;

  resizeCanvas: (width: number, height: number, anchorX?: -1 | 0 | 1, anchorY?: -1 | 0 | 1) => void;
  resizeImage: (width: number, height: number, dpi: number) => void;
  rotateCanvas: (mode: "90cw" | "90ccw" | "180" | "fliph" | "flipv") => void;
  cropToSelection: () => void;
  trimTransparentPixels: () => void;

  setSelection: (sel: SelectionState) => void;
  setSelectionDraft: (draft: { w: number; h: number } | null) => void;
  commitSelection: (sel: SelectionState, mode?: SelectionMode) => void;
  refineSelection: (opts: { feather?: number; expand?: number }) => void;
  selectAll: () => void;
  clearSelection: () => void;
  reselect: () => void;
  selectLayerBounds: () => void;
  modifySelection: (delta: number) => void;
  deleteSelectionPixels: () => void;

  applyFilter: (name: FilterName, value?: number) => Promise<void>;
  repeatLastFilter: () => Promise<void>;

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

type EditorPatch = Partial<EditorData>;
type SetEditor = (partial: EditorPatch | ((state: EditorState) => EditorPatch)) => void;

function createEditorModel(set: SetEditor, get: () => EditorState): EditorState {
  return {
  screen: "hub",
  hubNav: "home",
  documents: [],
  activeDocumentId: null,
  tool: "move",
  toolOptions: defaultTools,
  view: defaultView,
  foreground: "#000000",
  background: "#ffffff",
  viewport: { zoom: 1, panX: 0, panY: 0 },
  viewportBox: { width: 960, height: 640 },
  viewportMeasured: false,
  history: [],
  historyIndex: -1,
  renderTick: 0,
  newProjectOpen: false,
  exportOpen: false,
  exportFormat: "png",
  cloudDialog: null,
  activeDialog: null,
  adCollapsed: false,
  panelsCollapsed: {
    history: false,
    swatches: false,
    adjustments: false,
    layers: false,
  },
  activeFlyout: null,
  topTab: "history",
  layerTab: "layers",
  panelsHidden: false,
  sessionReady: false,
  clipboard: null,
  lastSelection: null,
  lastFilter: null,
  cloneSource: null,
  cropBox: null,
  marqueeMode: "rect",
  lassoMode: "free",
  spacePan: false,
  selectionDraft: null,

  bump: () => set((s) => ({ renderTick: s.renderTick + 1 })),
  setSessionReady: (sessionReady) => set({ sessionReady }),
  setScreen: (screen) => set({ screen }),
  setHubNav: (hubNav) => set({ hubNav }),
  setTool: (tool) => set({ tool }),
  setToolOptions: (partial) =>
    set((s) => {
      const toolOptions = { ...s.toolOptions, ...partial };
      writeToolPrefs({
        shapeType: toolOptions.shapeType,
        selectionMode: toolOptions.selectionMode,
        feather: toolOptions.feather,
        antiAlias: toolOptions.antiAlias,
        marqueeStyle: toolOptions.marqueeStyle,
        marqueeWidth: toolOptions.marqueeWidth,
        marqueeHeight: toolOptions.marqueeHeight,
      });
      return { toolOptions };
    }),
  setForeground: (foreground) => set({ foreground }),
  setBackground: (background) => set({ background }),
  swapColors: () =>
    set((s) => ({ foreground: s.background, background: s.foreground })),
  resetColors: () => set({ foreground: "#000000", background: "#ffffff" }),
  setViewport: (v) => set((s) => ({ viewport: { ...s.viewport, ...v } })),
  setViewportBox: (viewportBox) =>
    set((s) => {
      if (
        s.viewportMeasured &&
        s.viewportBox.width === viewportBox.width &&
        s.viewportBox.height === viewportBox.height
      ) {
        return {};
      }
      const patch: EditorPatch = { viewportBox, viewportMeasured: true };
      const doc = s.documents.find((d) => d.id === s.activeDocumentId);
      if (doc && s.viewport.panX === 0 && s.viewport.panY === 0) {
        const previousFit = s.viewportMeasured
          ? computeFitZoom(doc.width, doc.height, s.viewportBox)
          : null;
        // Keep a fitted view fitted when the canvas is measured or resized.
        // A zoom the user chose stays as it is.
        if (previousFit == null || Math.abs(s.viewport.zoom - previousFit) < 0.001) {
          patch.viewport = {
            zoom: computeFitZoom(doc.width, doc.height, viewportBox),
            panX: 0,
            panY: 0,
          };
        }
      }
      return patch;
    }),

  zoomIn: () =>
    set((s) => ({
      screen: s.documents.length ? "editor" : s.screen,
      viewport: {
        ...s.viewport,
        zoom: Math.min(16, (s.viewport.zoom || 1) * 1.25),
      },
    })),

  zoomOut: () =>
    set((s) => ({
      screen: s.documents.length ? "editor" : s.screen,
      viewport: {
        ...s.viewport,
        zoom: Math.max(0.05, (s.viewport.zoom || 1) / 1.25),
      },
    })),

  fitTheArea: () => {
    const s = get();
    const doc = getActive(s);
    if (!doc) return;
    const zoom = computeFitZoom(doc.width, doc.height, s.viewportBox);
    set({
      screen: "editor",
      viewport: { zoom, panX: 0, panY: 0 },
    });
  },

  pixelToPixel: () =>
    set((s) => ({
      screen: s.documents.length ? "editor" : s.screen,
      viewport: { zoom: 1, panX: 0, panY: 0 },
    })),

  setView: (patch) =>
    set((s) => ({ view: { ...s.view, ...patch }, renderTick: s.renderTick + 1 })),
  toggleExtras: () =>
    set((s) => ({
      view: { ...s.view, extras: !s.view.extras },
      renderTick: s.renderTick + 1,
    })),
  toggleShow: (key) =>
    set((s) => {
      const next = !s.view.show[key];
      return {
        view: {
          ...s.view,
          extras: next ? true : s.view.extras,
          show: { ...s.view.show, [key]: next },
        },
        renderTick: s.renderTick + 1,
      };
    }),
  setAllShow: (enabled) =>
    set((s) => ({
      view: {
        ...s.view,
        extras: enabled ? true : s.view.extras,
        show: {
          layerEdges: enabled,
          selectionEdges: enabled,
          targetPath: enabled,
          guides: enabled,
          grid: enabled,
          smartGuides: enabled,
          slices: enabled,
        },
      },
      renderTick: s.renderTick + 1,
    })),
  toggleRulers: () =>
    set((s) => ({
      view: { ...s.view, rulers: !s.view.rulers },
      renderTick: s.renderTick + 1,
    })),
  toggleSnap: () =>
    set((s) => ({ view: { ...s.view, snap: !s.view.snap } })),
  toggleSnapTo: (key) =>
    set((s) => {
      const next = !s.view.snapTo[key];
      return {
        view: {
          ...s.view,
          snap: next ? true : s.view.snap,
          snapTo: { ...s.view.snapTo, [key]: next },
        },
      };
    }),
  toggleLockGuides: () =>
    set((s) => ({ view: { ...s.view, lockGuides: !s.view.lockGuides } })),
  togglePatternPreview: () =>
    set((s) => ({
      screen: s.documents.length ? "editor" : s.screen,
      view: { ...s.view, patternPreview: !s.view.patternPreview },
      renderTick: s.renderTick + 1,
    })),
  setScreenMode: (screenMode) =>
    set((s) => ({
      screen: s.documents.length ? "editor" : s.screen,
      view: { ...s.view, screenMode },
    })),

  setNewProjectOpen: (newProjectOpen) => set({ newProjectOpen }),
  setExportOpen: (exportOpen) => set({ exportOpen }),
  openExportAs: (format) =>
    set((s) => ({
      exportFormat: format ?? s.exportFormat,
      exportOpen: true,
    })),
  setCloudDialog: (cloudDialog) => set({ cloudDialog }),
  setActiveDialog: (activeDialog) => set({ activeDialog }),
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
      panelsHidden: false,
      panelsCollapsed: {
        ...s.panelsCollapsed,
        [key]: !s.panelsCollapsed[key],
      },
    })),
  setActiveFlyout: (activeFlyout) => set({ activeFlyout }),
  setTopTab: (topTab) =>
    set((s) => ({
      topTab,
      panelsHidden: false,
      panelsCollapsed: { ...s.panelsCollapsed, history: false },
    })),
  setLayerTab: (layerTab) =>
    set((s) => ({
      layerTab,
      panelsHidden: false,
      panelsCollapsed: { ...s.panelsCollapsed, layers: false },
    })),
  setPanelsHidden: (panelsHidden) => set({ panelsHidden }),
  resetPanels: () =>
    set({
      panelsHidden: false,
      activeFlyout: null,
      topTab: "history",
      layerTab: "layers",
      panelsCollapsed: {
        history: false,
        swatches: false,
        adjustments: false,
        layers: false,
      },
      view: { ...get().view, screenMode: "standard" },
    }),

  ensureEditorOpen: () => {
    const s = get();
    if (s.documents.length > 0) {
      if (s.screen !== "editor") set({ screen: "editor" });
      return;
    }
    s.createDocument({
      name: "New Project",
      width: 1920,
      height: 1080,
      dpi: 72,
      background: { mode: "white", color: "#ffffff" },
    });
  },

  setMarqueeMode: (marqueeMode) => {
    writeToolPrefs({ marqueeMode });
    set({ marqueeMode });
  },
  setLassoMode: (lassoMode) => {
    writeToolPrefs({ lassoMode });
    set({ lassoMode });
  },
  setSpacePan: (spacePan) => set({ spacePan }),
  setCloneSource: (cloneSource) => set({ cloneSource }),
  setCropBox: (cropBox) => set({ cropBox }),

  activeDocument: () => getActive(get()),

  createDocument: (input) => {
    const doc = createBlankDocument(input);
    bumpHistoryEpoch();
    set((s) => ({
      documents: [...s.documents, doc],
      activeDocumentId: doc.id,
      screen: "editor",
      newProjectOpen: false,
      history: [],
      historyIndex: -1,
      viewport: { zoom: computeFitZoom(doc.width, doc.height, s.viewportBox), panX: 0, panY: 0 },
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
    // Template layers are listed bottom-to-top. The editor stores the top layer first.
    const layers: Layer[] = [
      ...[...tpl.layers].reverse().map((l) => ({
        ...l,
        id: uid("layer"),
        effects: l.effects ?? {},
      })),
      bgLayer,
    ];
    for (const layer of layers) {
      if (layer.kind === "raster" && layer.imageDataUrl) {
        void hydrateLayerFromDataUrl(layer.id, layer.imageDataUrl, layer.width, layer.height).then(() => {
          get().bump();
        });
      }
    }
    const doc: EditorDocument = {
      id: uid("doc"),
      name: tpl.title,
      width: tpl.width,
      height: tpl.height,
      dpi: 72,
      colorMode: "RGB",
      background: bg,
      layers,
      activeLayerId: layers[0]?.id ?? bgLayer.id,
      selection: emptySelection(),
      guides: [],
      slices: [],
      dirty: false,
    };
    bumpHistoryEpoch();
    set((s) => ({
      documents: [...s.documents, doc],
      activeDocumentId: doc.id,
      screen: "editor",
      newProjectOpen: false,
      history: [],
      historyIndex: -1,
      viewport: { zoom: computeFitZoom(doc.width, doc.height, s.viewportBox), panX: 0, panY: 0 },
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
        guides: [],
        slices: [],
        dirty: false,
      };
      bumpHistoryEpoch();
      set((s) => ({
        documents: [...s.documents, doc],
        activeDocumentId: doc.id,
        screen: "editor",
        history: [],
        historyIndex: -1,
        viewport: { zoom: computeFitZoom(doc.width, doc.height, s.viewportBox), panX: 0, panY: 0 },
        renderTick: s.renderTick + 1,
      }));
      await get().pushHistory("Open image");
    } finally {
      URL.revokeObjectURL(url);
    }
  },

  placeImageFile: async (file) => {
    const doc = getActive(get());
    if (!doc) {
      await get().openImageFile(file);
      return;
    }
    const url = URL.createObjectURL(file);
    try {
      const img = await loadImage(url);
      const scale = Math.min(1, doc.width / img.width, doc.height / img.height);
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));
      const layerId = uid("layer");
      const canvas = ensureLayerCanvas(layerId, w, h);
      canvas.getContext("2d")?.drawImage(img, 0, 0, w, h);
      const layer: Layer = {
        id: layerId,
        name: file.name.replace(/\.[^.]+$/, "") || "Placed Image",
        kind: "raster",
        visible: true,
        locked: false,
        opacity: 100,
        blendMode: "normal",
        x: Math.round((doc.width - w) / 2),
        y: Math.round((doc.height - h) / 2),
        width: w,
        height: h,
        rotation: 0,
        parentId: null,
        effects: {},
      };
      set((s) => ({
        screen: "editor",
        ...patchActive(s, (d) => ({
          ...d,
          layers: insertAboveActive(d.layers, d.activeLayerId, layer),
          activeLayerId: layerId,
          dirty: true,
        })),
      }));
      await get().pushHistory("Place image");
    } finally {
      URL.revokeObjectURL(url);
    }
  },

  openProjectJson: async (file) => {
    await get().openProjectText(await file.text(), { name: file.name, cloudId: null });
  },

  openProjectText: async (text, opts = {}) => {
    const parsed = JSON.parse(text) as EditorDocument & { version?: number };
    const doc = await restoreSnapshot(JSON.stringify(parsed));
    doc.id = uid("doc");
    doc.name = parsed.name || opts.name || "Untitled";
    doc.cloudId = opts.cloudId === undefined ? (parsed.cloudId ?? null) : opts.cloudId;
    bumpHistoryEpoch();
    set((s) => ({
      documents: [...s.documents, doc],
      activeDocumentId: doc.id,
      screen: "editor",
      history: [],
      historyIndex: -1,
      viewport: { zoom: computeFitZoom(doc.width, doc.height, s.viewportBox), panX: 0, panY: 0 },
      renderTick: s.renderTick + 1,
    }));
    await get().pushHistory("Open project");
  },

  setDocumentCloud: (docId, cloudId, name) =>
    set((s) => ({
      documents: s.documents.map((d) => (d.id === docId ? { ...d, cloudId, name, dirty: false } : d)),
    })),

  closeDocument: (id) => {
    const state = get();
    const doc = state.documents.find((d) => d.id === id);
    doc?.layers.forEach((l) => deleteLayerCanvas(l.id));
    const documents = state.documents.filter((d) => d.id !== id);
    const activeDocumentId =
      state.activeDocumentId === id
        ? documents[documents.length - 1]?.id ?? null
        : state.activeDocumentId;
    bumpHistoryEpoch();
    set({
      documents,
      activeDocumentId,
      screen: documents.length ? "editor" : "hub",
      history: [],
      historyIndex: -1,
      renderTick: state.renderTick + 1,
    });
  },

  closeAllDocuments: () => {
    const state = get();
    state.documents.forEach((doc) => doc.layers.forEach((l) => deleteLayerCanvas(l.id)));
    bumpHistoryEpoch();
    set({
      documents: [],
      activeDocumentId: null,
      screen: "hub",
      history: [],
      historyIndex: -1,
      renderTick: state.renderTick + 1,
    });
  },

  setActiveDocument: (id) => {
    if (get().activeDocumentId === id) return;
    bumpHistoryEpoch();
    set((s) => ({
      activeDocumentId: id,
      history: [],
      historyIndex: -1,
      renderTick: s.renderTick + 1,
    }));
  },

  updateActiveDocument: (fn) => set((s) => patchActive(s, fn)),

  pushHistory: (label) => {
    const doc = getActive(get());
    if (!doc) return Promise.resolve();
    const snap = snapshotDocument(doc);
    const docId = doc.id;
    return enqueueHistory(async (epoch) => {
      if (epoch !== historyEpoch || get().activeDocumentId !== docId) return;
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
    });
  },

  undo: () =>
    enqueueHistory(async (epoch) => {
      if (epoch !== historyEpoch) return;
      const { history, historyIndex } = get();
      if (historyIndex <= 0) return;
      const next = historyIndex - 1;
      const doc = await restoreSnapshot(history[next].snapshot);
      if (epoch !== historyEpoch) return;
      set((s) => ({
        ...patchActive(s, () => doc),
        historyIndex: next,
      }));
    }),

  redo: () =>
    enqueueHistory(async (epoch) => {
      if (epoch !== historyEpoch) return;
      const { history, historyIndex } = get();
      if (historyIndex >= history.length - 1) return;
      const next = historyIndex + 1;
      const doc = await restoreSnapshot(history[next].snapshot);
      if (epoch !== historyEpoch) return;
      set((s) => ({
        ...patchActive(s, () => doc),
        historyIndex: next,
      }));
    }),

  jumpHistory: (index) =>
    enqueueHistory(async (epoch) => {
      if (epoch !== historyEpoch) return;
      const { history } = get();
      if (index < 0 || index >= history.length) return;
      const doc = await restoreSnapshot(history[index].snapshot);
      if (epoch !== historyEpoch) return;
      set((s) => ({
        ...patchActive(s, () => doc),
        historyIndex: index,
      }));
    }),

  addGuide: (axis, pos) => {
    const rounded = Math.round(pos);
    set((s) => ({
      view: {
        ...s.view,
        extras: true,
        show: { ...s.view.show, guides: true },
      },
      ...patchActive(s, (d) => ({
        ...d,
        guides: [...(d.guides ?? []), { id: uid("guide"), axis, pos: rounded }],
        dirty: true,
      })),
    }));
  },

  addGuides: (items, replace = false) => {
    const nextGuides: Guide[] = items.map((g) => ({
      id: uid("guide"),
      axis: g.axis,
      pos: Math.round(g.pos),
    }));
    set((s) => ({
      view: {
        ...s.view,
        extras: true,
        show: { ...s.view.show, guides: true },
      },
      ...patchActive(s, (d) => ({
        ...d,
        guides: replace ? nextGuides : [...(d.guides ?? []), ...nextGuides],
        dirty: true,
      })),
    }));
  },

  updateGuide: (id, pos) =>
    set((s) =>
      patchActive(s, (d) => ({
        ...d,
        guides: (d.guides ?? []).map((g) => (g.id === id ? { ...g, pos: Math.round(pos) } : g)),
        dirty: true,
      })),
    ),

  removeGuide: (id) =>
    set((s) =>
      patchActive(s, (d) => ({
        ...d,
        guides: (d.guides ?? []).filter((g) => g.id !== id),
        dirty: true,
      })),
    ),

  clearGuides: () =>
    set((s) =>
      patchActive(s, (d) => ({
        ...d,
        guides: [],
        dirty: true,
      })),
    ),

  guidesFromActiveLayer: () => {
    const doc = getActive(get());
    if (!doc?.activeLayerId) return;
    const layer = doc.layers.find((l) => l.id === doc.activeLayerId);
    if (!layer || layer.kind === "group") return;
    get().addGuides([
      { axis: "x", pos: layer.x },
      { axis: "x", pos: layer.x + layer.width },
      { axis: "y", pos: layer.y },
      { axis: "y", pos: layer.y + layer.height },
    ]);
  },

  slicesFromGuides: () => {
    const doc = getActive(get());
    if (!doc) return;
    const xs = Array.from(
      new Set([
        0,
        ...(doc.guides ?? [])
          .filter((g) => g.axis === "x" && g.pos > 0 && g.pos < doc.width)
          .map((g) => Math.round(g.pos)),
        doc.width,
      ]),
    ).sort((a, b) => a - b);
    const ys = Array.from(
      new Set([
        0,
        ...(doc.guides ?? [])
          .filter((g) => g.axis === "y" && g.pos > 0 && g.pos < doc.height)
          .map((g) => Math.round(g.pos)),
        doc.height,
      ]),
    ).sort((a, b) => a - b);

    const slices: Slice[] = [];
    for (let ry = 0; ry < ys.length - 1; ry++) {
      for (let cx = 0; cx < xs.length - 1; cx++) {
        slices.push({
          id: uid("slice"),
          name: "",
          x: xs[cx],
          y: ys[ry],
          w: xs[cx + 1] - xs[cx],
          h: ys[ry + 1] - ys[ry],
        });
      }
    }
    set((s) => ({
      view: {
        ...s.view,
        extras: true,
        show: { ...s.view.show, slices: true },
      },
      ...patchActive(s, (d) => ({ ...d, slices, dirty: true })),
    }));
  },

  sliceFromActiveLayer: () => {
    const doc = getActive(get());
    if (!doc?.activeLayerId) return;
    const layer = doc.layers.find((l) => l.id === doc.activeLayerId);
    if (!layer || layer.kind === "group") return;
    const slice: Slice = {
      id: uid("slice"),
      name: layer.name,
      x: Math.round(layer.x),
      y: Math.round(layer.y),
      w: Math.max(1, Math.round(layer.width)),
      h: Math.max(1, Math.round(layer.height)),
    };
    set((s) => ({
      view: {
        ...s.view,
        extras: true,
        show: { ...s.view.show, slices: true },
      },
      ...patchActive(s, (d) => ({
        ...d,
        slices: [...(d.slices ?? []), slice],
        dirty: true,
      })),
    }));
  },

  clearSlices: () =>
    set((s) =>
      patchActive(s, (d) => ({
        ...d,
        slices: [],
        dirty: true,
      })),
    ),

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
        layers: insertAboveActive(d.layers, d.activeLayerId, layer),
        activeLayerId: id,
        dirty: true,
      })),
    );
    void get().pushHistory("Add layer");
  },

  addTextLayer: (x, y, content = "Text") => {
    const opts = get().toolOptions;
    const lines = content.split("\n");
    const longest = Math.max(...lines.map((l) => l.length), 4);
    const layer: Layer = {
      id: uid("layer"),
      name: content.slice(0, 24) || "Text",
      kind: "text",
      visible: true,
      locked: false,
      opacity: 100,
      blendMode: "normal",
      x,
      y,
      width: Math.max(160, Math.round(longest * opts.fontSize * 0.65)),
      height: Math.max(opts.fontSize * 1.4, Math.round(lines.length * opts.fontSize * 1.3)),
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
        layers: insertAboveActive(d.layers, d.activeLayerId, layer),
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
        layers: insertAboveActive(d.layers, d.activeLayerId, layer),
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
        layers: insertAboveActive(d.layers, d.activeLayerId, layer),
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
    const from = doc.layers.findIndex((l) => l.id === source.id);
    const block = doc.layers.slice(from, blockEnd(doc.layers, from));
    const ids = new Map(block.map((l) => [l.id, uid(l.kind === "group" ? "group" : "layer")]));
    const copies = block.map((l, i): Layer => {
      const newId = ids.get(l.id)!;
      if (getLayerCanvas(l.id)) cloneLayerCanvas(l.id, newId);
      return {
        ...l,
        id: newId,
        name: i === 0 ? `${l.name} copy` : l.name,
        parentId: i === 0 ? l.parentId : (ids.get(l.parentId ?? "") ?? l.parentId),
      };
    });
    const newId = copies[0].id;
    set((s) =>
      patchActive(s, (d) => {
        const idx = d.layers.findIndex((l) => l.id === source.id);
        const layers = [...d.layers];
        layers.splice(idx, 0, ...copies);
        return { ...d, layers, activeLayerId: newId, dirty: true };
      }),
    );
    void get().pushHistory("Duplicate layer");
  },

  deleteLayer: (id) => {
    const doc = getActive(get());
    if (!doc) return;
    const targets = id ? [id] : selectedLayerIds(doc);
    if (targets.length === 0) return;
    const remove = new Set(targets.flatMap((t) => blockIds(doc.layers, t)));
    if (remove.size === 0 || remove.size >= doc.layers.length) return;
    const idx = doc.layers.findIndex((l) => remove.has(l.id));
    remove.forEach((lid) => deleteLayerCanvas(lid));
    set((s) =>
      patchActive(s, (d) => {
        const layers = d.layers.filter((l) => !remove.has(l.id));
        return {
          ...d,
          layers,
          activeLayerId: (layers[Math.min(idx, layers.length - 1)] ?? layers[0])?.id ?? null,
          selectedLayerIds: undefined,
          dirty: true,
        };
      }),
    );
    void get().pushHistory("Delete layer");
  },

  moveLayer: (id, targetId, pos) => {
    const doc = getActive(get());
    if (!doc) return;
    const picked = selectedLayerIds(doc);
    const layers = picked.length > 1 && picked.includes(id)
      ? moveBlocks(doc.layers, picked, targetId, pos)
      : moveBlock(doc.layers, id, targetId, pos);
    if (!layers) return;
    const keep = picked.length > 1 && picked.includes(id);
    set((s) =>
      patchActive(s, (d) => ({
        ...d,
        layers,
        activeLayerId: id,
        selectedLayerIds: keep ? d.selectedLayerIds : [id],
        dirty: true,
      })),
    );
    void get().pushHistory(pos === "inside" ? "Move into group" : "Move layer");
  },

  groupLayer: (id) => {
    const doc = getActive(get());
    if (!doc) return;
    const ids = topLevelIds(doc.layers, id ? [id] : selectedLayerIds(doc));
    const target = doc.layers.find((l) => l.id === ids[0]);
    if (!target) return;
    const group: Layer = {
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
      parentId: target.parentId,
      effects: {},
    };
    set((s) =>
      patchActive(s, (d) => {
        const idx = d.layers.findIndex((l) => l.id === target.id);
        const withGroup = [...d.layers];
        withGroup.splice(idx, 0, group);
        const layers = moveBlocks(withGroup, ids, group.id, "inside") ?? withGroup;
        return { ...d, layers, activeLayerId: group.id, selectedLayerIds: [group.id], dirty: true };
      }),
    );
    void get().pushHistory("Group layers");
  },

  selectLayer: (id, mode) => {
    const doc = getActive(get());
    if (!doc) return;
    if (mode === "single" || !doc.activeLayerId) return get().setActiveLayer(id);
    const picked = selectedLayerIds(doc);
    let next: string[];
    let active = id;
    if (mode === "range") {
      next = rangeIds(doc.layers, doc.activeLayerId, id);
      active = doc.activeLayerId;
    } else if (picked.includes(id)) {
      next = picked.filter((p) => p !== id);
      if (next.length === 0) return;
      active = id === doc.activeLayerId ? next[next.length - 1] : doc.activeLayerId;
    } else {
      next = [...picked, id];
    }
    set((s) => patchActive(s, (d) => ({ ...d, activeLayerId: active, selectedLayerIds: next })));
  },

  toggleGroupCollapsed: (id) => {
    const layer = getActive(get())?.layers.find((l) => l.id === id);
    if (layer?.kind === "group") get().updateLayer(id, { collapsed: !layer.collapsed });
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

  arrangeLayer: (dir) => {
    const doc = getActive(get());
    if (!doc?.activeLayerId) return;
    const layer = doc.layers.find((l) => l.id === doc.activeLayerId);
    if (!layer) return;
    const sibs = siblings(doc.layers, layer);
    const idx = sibs.findIndex((l) => l.id === layer.id);
    const last = sibs.length - 1;
    if (dir === "front" && idx > 0) get().moveLayer(layer.id, sibs[0].id, "above");
    else if (dir === "forward" && idx > 0) get().moveLayer(layer.id, sibs[idx - 1].id, "above");
    else if (dir === "backward" && idx < last) get().moveLayer(layer.id, sibs[idx + 1].id, "below");
    else if (dir === "back" && idx < last) get().moveLayer(layer.id, sibs[last].id, "below");
  },

  mergeDown: () => {
    const doc = getActive(get());
    if (!doc?.activeLayerId) return;
    const idx = doc.layers.findIndex((l) => l.id === doc.activeLayerId);
    if (idx < 0 || idx >= doc.layers.length - 1) return;
    const top = doc.layers[idx];
    const below = doc.layers[idx + 1];
    if (top.kind === "group" || below.kind === "group" || below.parentId !== top.parentId) return;

    const mergedId = uid("layer");
    const canvas = ensureLayerCanvas(mergedId, doc.width, doc.height);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    drawLayer(ctx, below);
    drawLayer(ctx, top);

    deleteLayerCanvas(top.id);
    deleteLayerCanvas(below.id);

    const merged: Layer = {
      id: mergedId,
      name: below.name,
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
      parentId: below.parentId,
      effects: {},
    };
    set((s) =>
      patchActive(s, (d) => {
        const layers = [...d.layers];
        layers.splice(idx, 2, merged);
        return { ...d, layers, activeLayerId: mergedId, dirty: true };
      }),
    );
    void get().pushHistory("Merge down");
  },

  flattenImage: () => {
    const doc = getActive(get());
    if (!doc) return;
    const flat = flattenDocument(doc);
    doc.layers.forEach((l) => deleteLayerCanvas(l.id));
    const id = uid("layer");
    setLayerCanvas(id, flat);
    const bgLayer: Layer = {
      id,
      name: "Background",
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
        layers: [bgLayer],
        activeLayerId: id,
        dirty: true,
      })),
    );
    void get().pushHistory("Flatten image");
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

  updateLayers: (patches) => {
    set((s) =>
      patchActive(s, (d) => ({
        ...d,
        layers: d.layers.map((l) => (patches[l.id] ? { ...l, ...patches[l.id] } : l)),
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
    set((s) => patchActive(s, (d) => ({ ...d, activeLayerId: id, selectedLayerIds: [id] }))),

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

  fillActiveLayer: (color) => {
    const doc = getActive(get());
    if (!doc?.activeLayerId) return;
    const layer = doc.layers.find((l) => l.id === doc.activeLayerId);
    if (!layer || layer.locked) return;
    if (layer.kind === "shape" && layer.shape) {
      get().updateLayer(layer.id, { shape: { ...layer.shape, fill: color } });
      void get().pushHistory("Fill shape");
      return;
    }
    if (layer.kind === "text" && layer.text) {
      get().updateLayer(layer.id, { text: { ...layer.text, color } });
      void get().pushHistory("Fill text");
      return;
    }
    if (layer.kind !== "raster") return;
    const canvas = ensureLayerCanvas(layer.id, layer.width, layer.height);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.save();
    ctx.fillStyle = color;
    if (doc.selection.kind !== "none" && doc.selection.bounds) {
      const mask = canvasFromSelection(doc, doc.selection);
      if (mask) {
        const filled = document.createElement("canvas");
        filled.width = layer.width;
        filled.height = layer.height;
        const fctx = filled.getContext("2d");
        if (fctx) {
          fctx.fillStyle = color;
          fctx.fillRect(0, 0, layer.width, layer.height);
          fctx.globalCompositeOperation = "destination-in";
          fctx.drawImage(mask, -layer.x, -layer.y);
          ctx.drawImage(filled, 0, 0);
        }
      }
    } else {
      ctx.fillRect(0, 0, layer.width, layer.height);
    }
    ctx.restore();
    get().bump();
    void get().pushHistory("Fill");
  },

  rotateLayer: (deg) => {
    const doc = getActive(get());
    if (!doc?.activeLayerId) return;
    const layer = doc.layers.find((l) => l.id === doc.activeLayerId);
    if (!layer || layer.locked) return;
    get().updateLayer(layer.id, { rotation: (layer.rotation + deg) % 360 });
    void get().pushHistory(`Rotate ${deg}°`);
  },

  flipLayer: (dir) => {
    const doc = getActive(get());
    if (!doc?.activeLayerId) return;
    const layer = doc.layers.find((l) => l.id === doc.activeLayerId);
    if (!layer || layer.locked || layer.kind !== "raster") return;
    const src = getLayerCanvas(layer.id);
    if (!src) return;
    const dst = document.createElement("canvas");
    dst.width = src.width;
    dst.height = src.height;
    const ctx = dst.getContext("2d");
    if (!ctx) return;
    ctx.save();
    if (dir === "h") {
      ctx.translate(src.width, 0);
      ctx.scale(-1, 1);
    } else {
      ctx.translate(0, src.height);
      ctx.scale(1, -1);
    }
    ctx.drawImage(src, 0, 0);
    ctx.restore();
    setLayerCanvas(layer.id, dst);
    get().bump();
    void get().pushHistory(dir === "h" ? "Flip horizontal" : "Flip vertical");
  },

  resizeCanvas: (width, height, anchorX = 0, anchorY = 0) => {
    const doc = getActive(get());
    if (!doc) return;
    const w = Math.max(1, Math.round(width));
    const h = Math.max(1, Math.round(height));
    const dx = anchorX === -1 ? 0 : anchorX === 1 ? w - doc.width : Math.round((w - doc.width) / 2);
    const dy = anchorY === -1 ? 0 : anchorY === 1 ? h - doc.height : Math.round((h - doc.height) / 2);

    set((s) =>
      patchActive(s, (d) => ({
        ...d,
        width: w,
        height: h,
        layers: d.layers.map((l) => ({ ...l, x: l.x + dx, y: l.y + dy })),
        guides: (d.guides ?? []).map((g) => ({
          ...g,
          pos: g.axis === "x" ? g.pos + dx : g.pos + dy,
        })),
        dirty: true,
      })),
    );
    void get().pushHistory("Canvas size");
  },

  resizeImage: (width, height, dpi) => {
    const doc = getActive(get());
    if (!doc) return;
    const w = Math.max(1, Math.round(width));
    const h = Math.max(1, Math.round(height));
    const sx = w / doc.width;
    const sy = h / doc.height;

    const layers = doc.layers.map((l) => {
      const nw = Math.max(1, Math.round(l.width * sx));
      const nh = Math.max(1, Math.round(l.height * sy));
      if (l.kind === "raster") {
        const src = getLayerCanvas(l.id);
        if (src) {
          const dst = document.createElement("canvas");
          dst.width = nw;
          dst.height = nh;
          dst.getContext("2d")?.drawImage(src, 0, 0, nw, nh);
          setLayerCanvas(l.id, dst);
        }
      }
      return {
        ...l,
        x: Math.round(l.x * sx),
        y: Math.round(l.y * sy),
        width: nw,
        height: nh,
        text: l.text ? { ...l.text, fontSize: Math.max(6, Math.round(l.text.fontSize * sy)) } : undefined,
      };
    });

    set((s) =>
      patchActive(s, (d) => ({
        ...d,
        width: w,
        height: h,
        dpi: Math.max(1, Math.round(dpi)),
        layers,
        guides: (d.guides ?? []).map((g) => ({
          ...g,
          pos: Math.round(g.pos * (g.axis === "x" ? sx : sy)),
        })),
        dirty: true,
      })),
    );
    void get().pushHistory("Image size");
  },

  rotateCanvas: (mode) => {
    const doc = getActive(get());
    if (!doc) return;
    const swap = mode === "90cw" || mode === "90ccw";
    const newW = swap ? doc.height : doc.width;
    const newH = swap ? doc.width : doc.height;

    const layers = doc.layers.map((l) => {
      if (l.kind === "raster") {
        const src = getLayerCanvas(l.id);
        if (src) {
          const dst = document.createElement("canvas");
          dst.width = swap ? src.height : src.width;
          dst.height = swap ? src.width : src.height;
          const ctx = dst.getContext("2d")!;
          ctx.save();
          if (mode === "90cw") {
            ctx.translate(dst.width, 0);
            ctx.rotate(Math.PI / 2);
          } else if (mode === "90ccw") {
            ctx.translate(0, dst.height);
            ctx.rotate(-Math.PI / 2);
          } else if (mode === "180") {
            ctx.translate(dst.width, dst.height);
            ctx.rotate(Math.PI);
          } else if (mode === "fliph") {
            ctx.translate(dst.width, 0);
            ctx.scale(-1, 1);
          } else if (mode === "flipv") {
            ctx.translate(0, dst.height);
            ctx.scale(1, -1);
          }
          ctx.drawImage(src, 0, 0);
          ctx.restore();
          setLayerCanvas(l.id, dst);
        }
      }
      let nx = l.x;
      let ny = l.y;
      const nw = swap ? l.height : l.width;
      const nh = swap ? l.width : l.height;
      if (mode === "90cw") {
        nx = doc.height - (l.y + l.height);
        ny = l.x;
      } else if (mode === "90ccw") {
        nx = l.y;
        ny = doc.width - (l.x + l.width);
      } else if (mode === "180") {
        nx = doc.width - (l.x + l.width);
        ny = doc.height - (l.y + l.height);
      } else if (mode === "fliph") {
        nx = doc.width - (l.x + l.width);
      } else if (mode === "flipv") {
        ny = doc.height - (l.y + l.height);
      }
      return { ...l, x: nx, y: ny, width: nw, height: nh };
    });

    set((s) =>
      patchActive(s, (d) => ({
        ...d,
        width: newW,
        height: newH,
        layers,
        dirty: true,
      })),
    );
    void get().pushHistory(`Image rotation: ${mode}`);
  },

  cropToSelection: () => {
    const s = get();
    const doc = getActive(s);
    if (!doc) return;
    const box = s.cropBox ?? doc.selection.bounds;
    if (!box || box.w < 2 || box.h < 2) return;
    set((st) => ({
      cropBox: null,
      ...patchActive(st, (d) => ({
        ...d,
        width: Math.round(box.w),
        height: Math.round(box.h),
        layers: d.layers.map((l) => ({
          ...l,
          x: l.x - box.x,
          y: l.y - box.y,
        })),
        selection: emptySelection(),
        dirty: true,
      })),
    }));
    void get().pushHistory("Crop");
  },

  trimTransparentPixels: () => {
    const doc = getActive(get());
    if (!doc) return;
    const flat = flattenDocument(doc);
    const ctx = flat.getContext("2d");
    if (!ctx) return;
    const { width, height } = flat;
    const data = ctx.getImageData(0, 0, width, height).data;
    let minX = width;
    let minY = height;
    let maxX = -1;
    let maxY = -1;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        if (data[(y * width + x) * 4 + 3] > 0) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (maxX < minX || maxY < minY) return;
    const w = maxX - minX + 1;
    const h = maxY - minY + 1;
    if (w === width && h === height) return;
    set((s) =>
      patchActive(s, (d) => ({
        ...d,
        width: w,
        height: h,
        layers: d.layers.map((l) => ({ ...l, x: l.x - minX, y: l.y - minY })),
        dirty: true,
      })),
    );
    void get().pushHistory("Trim transparent pixels");
  },

  setSelection: (selection) =>
    set((s) => patchActive(s, (d) => ({ ...d, selection }))),
  setSelectionDraft: (selectionDraft) => set({ selectionDraft }),

  commitSelection: (incoming, mode) => {
    const doc = getActive(get());
    if (!doc) return;
    const { selectionMode, feather, antiAlias } = get().toolOptions;
    if (incoming.kind === "none") {
      get().setSelection(incoming);
      return;
    }
    const shaped = !antiAlias && (incoming.kind === "ellipse" || incoming.kind === "lasso")
      ? hardenSelection(doc, incoming)
      : incoming;
    let next = combineSelections(doc, doc.selection, { ...shaped, feather: 0 }, mode ?? selectionMode);
    if (feather > 0 && next.kind !== "none") next = applyFeather(doc, next, feather);
    get().setSelection(next);
  },

  refineSelection: ({ feather, expand }) => {
    const doc = getActive(get());
    if (!doc || doc.selection.kind === "none") return;
    if (expand) get().modifySelection(expand);
    const current = getActive(get())?.selection;
    if (!current || current.kind === "none") return;
    if (feather && feather > 0) get().setSelection(applyFeather(doc, current, feather));
  },

  selectAll: () => {
    const doc = getActive(get());
    if (!doc) return;
    get().setSelection({
      kind: "rect",
      bounds: { x: 0, y: 0, w: doc.width, h: doc.height },
      path: null,
      maskDataUrl: null,
    });
  },

  clearSelection: () => {
    const doc = getActive(get());
    if (doc && doc.selection.kind !== "none") {
      set({ lastSelection: doc.selection });
    }
    get().setSelection(emptySelection());
  },

  reselect: () => {
    const last = get().lastSelection;
    if (!last || last.kind === "none") return;
    get().setSelection(last);
  },

  selectLayerBounds: () => {
    const doc = getActive(get());
    if (!doc?.activeLayerId) return;
    const layer = doc.layers.find((l) => l.id === doc.activeLayerId);
    if (!layer || layer.kind === "group") return;
    get().setSelection({
      kind: "rect",
      bounds: { x: layer.x, y: layer.y, w: layer.width, h: layer.height },
      path: null,
      maskDataUrl: null,
    });
  },

  modifySelection: (delta) => {
    const doc = getActive(get());
    if (!doc || !doc.selection.bounds || !delta) return;
    get().setSelection(morphSelection(doc, doc.selection, delta));
  },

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
    const mask = canvasFromSelection(doc, doc.selection);
    if (mask) ctx.drawImage(mask, -layer.x, -layer.y);
    else if (doc.selection.kind === "ellipse") {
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
      case "emboss":
        filters.emboss(layer.id);
        break;
      case "findEdges":
        filters.findEdges(layer.id);
        break;
      case "noise":
        filters.addNoise(layer.id, value || 25);
        break;
      case "pixelate":
        filters.pixelate(layer.id, value || 12);
        break;
      case "posterize":
        filters.posterize(layer.id, value || 4);
        break;
      case "threshold":
        filters.threshold(layer.id, value || 128);
        break;
      case "solarize":
        filters.solarize(layer.id);
        break;
      case "autoTone":
      case "autoColor":
        filters.autoLevels(layer.id, true);
        break;
      case "autoContrast":
        filters.autoLevels(layer.id, false);
        break;
      case "motionBlur":
        filters.motionBlur(layer.id, value || 12);
        break;
      case "ripple":
        filters.ripple(layer.id, value || 6, value ? value * 6 : 40);
        break;
      case "offset":
        filters.offsetHalf(layer.id);
        break;
      case "highPass":
        filters.highPass(layer.id, value || 6);
        break;
      case "tiltShift":
        filters.tiltShift(layer.id, value || 10);
        break;
      case "clouds":
        filters.clouds(layer.id, get().foreground, get().background);
        break;
    }
    set({ lastFilter: { name, value } });
    get().bump();
    await get().pushHistory(`Filter: ${name}`);
  },

  repeatLastFilter: async () => {
    const last = get().lastFilter;
    if (!last) return;
    await get().applyFilter(last.name, last.value);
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
        layers: insertAboveActive(d.layers, d.activeLayerId, layer),
        activeLayerId: newId,
        dirty: true,
      })),
    );
    void get().pushHistory("Paste layer");
  },

  renameDocument: (name) =>
    set((s) => patchActive(s, (d) => ({ ...d, name, dirty: true }))),
  };
}

function dataOnly(patch: Partial<EditorState>): EditorPatch {
  const next: EditorPatch = {};
  for (const key of Object.keys(patch) as (keyof EditorState)[]) {
    const value = patch[key];
    if (typeof value !== "function") (next as Record<string, unknown>)[key] = value;
  }
  return next;
}

function getEditor(): EditorState {
  return { ...store.getState().editor, ...editorActions };
}

function setEditor(partial: EditorPatch | ((state: EditorState) => EditorPatch)) {
  const patch = typeof partial === "function" ? partial(getEditor()) : partial;
  store.dispatch(editorPatched(dataOnly(patch)));
}

const editorModel = createEditorModel(setEditor, getEditor);
const editorActions = Object.fromEntries(
  Object.entries(editorModel).filter(([, value]) => typeof value === "function"),
) as Omit<EditorState, keyof EditorData>;

function subscribeEditor(onStoreChange: () => void) {
  return store.subscribe(onStoreChange);
}

function shallowEqual(a: unknown, b: unknown) {
  if (Object.is(a, b)) return true;
  if (!a || !b || typeof a !== "object" || typeof b !== "object") return false;
  const left = a as Record<string, unknown>;
  const right = b as Record<string, unknown>;
  const keys = Object.keys(left);
  if (keys.length !== Object.keys(right).length) return false;
  return keys.every((key) => Object.is(left[key], right[key]));
}

function useEditorStoreHook<T>(selector: (state: EditorState) => T): T {
  const selectorRef = useRef(selector);
  selectorRef.current = selector;
  const snapshotRef = useRef<{ editor: unknown; value: T } | null>(null);

  const getSnapshot = () => {
    const editor = store.getState().editor;
    const cached = snapshotRef.current;
    if (cached && cached.editor === editor) return cached.value;
    const value = selectorRef.current(getEditor());
    if (cached && shallowEqual(cached.value, value)) {
      snapshotRef.current = { editor, value: cached.value };
      return cached.value;
    }
    snapshotRef.current = { editor, value };
    return value;
  };

  return useSyncExternalStore(subscribeEditor, getSnapshot, getSnapshot);
}

export const useEditorStore = Object.assign(useEditorStoreHook, {
  getState: getEditor,
  setState: setEditor,
  subscribe(listener: (state: EditorState, prev: EditorState) => void) {
    let prev = getEditor();
    return store.subscribe(() => {
      const next = getEditor();
      listener(next, prev);
      prev = next;
    });
  },
});

function computeFitZoom(
  w: number,
  h: number,
  box?: { width: number; height: number },
) {
  let availW = box?.width ?? 0;
  let availH = box?.height ?? 0;
  if ((!availW || !availH) && typeof window !== "undefined") {
    availW = Math.max(320, window.innerWidth - 560);
    availH = Math.max(240, window.innerHeight - 160);
  }
  if (!availW || !availH) return 0.5;
  const raw = Math.min(availW / w, availH / h) * 0.88;
  return Math.min(8, Math.max(0.05, raw));
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Image load failed"));
    img.src = src;
  });
}

// Layer content boxes (Move tool) are cached until the document changes.
let boundsTick = store.getState().editor.renderTick;
store.subscribe(() => {
  const tick = store.getState().editor.renderTick;
  if (tick === boundsTick) return;
  boundsTick = tick;
  setBoundsTick(tick);
});
