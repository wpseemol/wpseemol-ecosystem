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
  /** Groups only: children hidden in the Layers panel */
  collapsed?: boolean;
  effects: LayerEffect;
  text?: TextLayerData;
  shape?: ShapeLayerData;
  /** PNG data URL snapshot for persistence / history */
  imageDataUrl?: string | null;
};

export type SelectionKind = "rect" | "ellipse" | "lasso" | "wand" | "mask" | "none";

export type SelectionMode = "new" | "add" | "subtract" | "intersect" | "exclude";
export type MarqueeStyle = "free" | "ratio" | "fixed";

export type SelectionState = {
  kind: SelectionKind;
  /** Normalized document coords path or rect */
  bounds: { x: number; y: number; w: number; h: number } | null;
  path: { x: number; y: number }[] | null;
  maskDataUrl: string | null;
  /** Soft edge in document pixels; 0 is a hard edge */
  feather?: number;
};

export type DocumentBackground = {
  mode: BackgroundMode;
  color: string;
};

export type Guide = {
  id: string;
  /** `"x"` = vertical guide at x px; `"y"` = horizontal guide at y px */
  axis: "x" | "y";
  pos: number;
};

export type Slice = {
  id: string;
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
};

export type ViewShowOptions = {
  layerEdges: boolean;
  selectionEdges: boolean;
  targetPath: boolean;
  guides: boolean;
  grid: boolean;
  smartGuides: boolean;
  slices: boolean;
};

export type SnapToOptions = {
  guides: boolean;
  grid: boolean;
  layers: boolean;
  docBounds: boolean;
  slices: boolean;
};

export type ViewSettings = {
  extras: boolean;
  show: ViewShowOptions;
  rulers: boolean;
  snap: boolean;
  snapTo: SnapToOptions;
  lockGuides: boolean;
  patternPreview: boolean;
  screenMode: "standard" | "menubar";
};

export type RightFlyout = "info" | "adjust" | "brush" | "character" | "style";

export type ActiveDialog =
  | null
  | { kind: "addGuides" }
  | { kind: "canvasSize" }
  | { kind: "imageSize" }
  | { kind: "fileInfo" }
  | { kind: "shortcuts" }
  | { kind: "renameLayer" }
  | { kind: "fill" }
  | { kind: "stroke" }
  | { kind: "preferences" }
  | { kind: "about" }
  | { kind: "refineEdge" }
  | { kind: "textPrompt"; x: number; y: number; layerId?: string; initial?: string };

export type FilterName =
  | "brightness"
  | "contrast"
  | "hue"
  | "saturation"
  | "blur"
  | "sharpen"
  | "grayscale"
  | "invert"
  | "sepia"
  | "vignette"
  | "emboss"
  | "findEdges"
  | "noise"
  | "pixelate"
  | "posterize"
  | "threshold"
  | "solarize"
  | "autoTone"
  | "autoContrast"
  | "autoColor"
  | "motionBlur"
  | "ripple"
  | "offset"
  | "highPass"
  | "tiltShift"
  | "clouds";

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
  /** Layers picked with Ctrl / Shift in the Layers panel; read it through `selectedLayerIds(doc)` */
  selectedLayerIds?: string[];
  selection: SelectionState;
  guides?: Guide[];
  slices?: Slice[];
  dirty: boolean;
  /** Set when the document was opened from / saved to the user's cloud projects. */
  cloudId?: string | null;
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
  /** Auto-Select picks the layer under the cursor, or the folder it sits in */
  autoSelectMode: "layer" | "group";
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
  selectionMode: SelectionMode;
  feather: number;
  antiAlias: boolean;
  marqueeStyle: MarqueeStyle;
  marqueeWidth: number;
  marqueeHeight: number;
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
