export type ToolId =
  | "move"
  | "marquee"
  | "lasso"
  | "wand"
  | "crop"
  | "eyedropper"
  | "heal"
  | "clone"
  | "brush"
  | "eraser"
  | "gradient"
  | "bucket"
  | "blur"
  | "sharpen"
  | "text"
  | "pen"
  | "shape"
  | "hand"
  | "zoom";

export type BlendMode =
  | "normal"
  | "multiply"
  | "screen"
  | "overlay"
  | "darken"
  | "lighten";

export type ShapeType = "rect" | "ellipse" | "line" | "star" | "polygon";

export type LayerKind = "raster" | "text" | "shape" | "group" | "adjustment";

export type BackgroundMode = "white" | "transparent" | "black" | "custom";

export type ColorUnit = "px" | "in" | "mm";

export type LayerEffect = {
  dropShadow?: {
    enabled: boolean;
    color: string;
    blur: number;
    offsetX: number;
    offsetY: number;
    opacity: number;
  };
  stroke?: {
    enabled: boolean;
    color: string;
    width: number;
  };
  outerGlow?: {
    enabled: boolean;
    color: string;
    blur: number;
    opacity: number;
  };
};

export type TextLayerData = {
  content: string;
  fontFamily: string;
  fontSize: number;
  bold: boolean;
  italic: boolean;
  align: "left" | "center" | "right";
  color: string;
};

export type ShapeLayerData = {
  shape: ShapeType;
  fill: string;
  stroke: string;
  strokeWidth: number;
  cornerRadius: number;
  points?: number;
};

export type Layer = {
  id: string;
  name: string;
  kind: LayerKind;
  visible: boolean;
  locked: boolean;
  opacity: number;
  blendMode: BlendMode;
  /** Document-space transform */
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  parentId: string | null;
  effects: LayerEffect;
  text?: TextLayerData;
  shape?: ShapeLayerData;
  /** PNG data URL snapshot for persistence / history */
  imageDataUrl?: string | null;
};

export type SelectionKind = "rect" | "ellipse" | "lasso" | "wand" | "none";

export type SelectionState = {
  kind: SelectionKind;
  /** Normalized document coords path or rect */
  bounds: { x: number; y: number; w: number; h: number } | null;
  path: { x: number; y: number }[] | null;
  maskDataUrl: string | null;
};

export type DocumentBackground = {
  mode: BackgroundMode;
  color: string;
};

export type EditorDocument = {
  id: string;
  name: string;
  width: number;
  height: number;
  dpi: number;
  colorMode: "RGB";
  background: DocumentBackground;
  layers: Layer[];
  activeLayerId: string | null;
  selection: SelectionState;
  dirty: boolean;
};

export type HistoryEntry = {
  id: string;
  label: string;
  at: number;
  /** Serialized document snapshot (layers imageDataUrl included) */
  snapshot: string;
};

export type ViewportState = {
  zoom: number;
  panX: number;
  panY: number;
};

export type ToolOptions = {
  brushSize: number;
  brushHardness: number;
  brushOpacity: number;
  brushFlow: number;
  autoSelect: boolean;
  showTransform: boolean;
  shapeType: ShapeType;
  shapeFill: string;
  shapeStroke: string;
  shapeStrokeWidth: number;
  shapeCornerRadius: number;
  fontFamily: string;
  fontSize: number;
  fontBold: boolean;
  fontItalic: boolean;
  textAlign: "left" | "center" | "right";
  textColor: string;
  gradientMode: "linear" | "radial";
  fillTolerance: number;
  wandTolerance: number;
  cropAspect: "free" | "1:1" | "16:9" | "4:3" | "original";
};

export type EditorScreen = "hub" | "editor";

export type HubNav =
  | "home"
  | "device"
  | "vault"
  | "gdrive"
  | "drop"
  | "raster"
  | "vector"
  | "templates";

export type ProjectPreset = {
  id: string;
  name: string;
  category: "Popular" | "Social" | "Print" | "Photo" | "Screen" | "Mobile" | "Ads";
  width: number;
  height: number;
};

export type TemplateCard = {
  id: string;
  title: string;
  category: string;
  width: number;
  height: number;
  withPhotos: boolean;
  withShapes: boolean;
  thumbnail: string;
  layers: Omit<Layer, "id">[];
};
