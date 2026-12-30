import type { ExportFormat } from "@/lib/exportDocument";
import type {
  ActiveDialog,
  EditorDocument,
  EditorScreen,
  FilterName,
  HistoryEntry,
  HubNav,
  Layer,
  RightFlyout,
  SelectionState,
  ToolId,
  ToolOptions,
  ViewSettings,
  ViewportState,
} from "@/types/editor";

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

/** Serializable editor state. Pixel buffers stay in the layer canvas map, not in Redux. */
export type EditorData = {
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
  /** False until the canvas reports its real size. Fit zoom waits for that. */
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
};

export const initialEditorState: EditorData = {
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
};
