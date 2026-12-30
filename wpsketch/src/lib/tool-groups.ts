import type { IconName } from "@/components/editor/icons";
import type { ShapeType, ToolId } from "@/types/editor";

export type ToolPick = {
  id: string;
  tool: ToolId;
  label: string;
  key: string;
  icon: IconName;
  marqueeMode?: "rect" | "ellipse";
  lassoMode?: "free" | "polygon";
  shapeType?: ShapeType;
};

export type ToolGroup = {
  id: string;
  picks: ToolPick[];
};

/** Photopea-style slots: one toolbar button, right-click / long-press for the rest. */
export const TOOL_GROUPS: ToolGroup[] = [
  { id: "move", picks: [{ id: "move", tool: "move", label: "Move Tool", key: "V", icon: "move" }] },
  {
    id: "marquee",
    picks: [
      { id: "marquee-rect", tool: "marquee", label: "Rectangle Select", key: "M", icon: "marquee", marqueeMode: "rect" },
      { id: "marquee-ellipse", tool: "marquee", label: "Ellipse Select", key: "M", icon: "ellipse", marqueeMode: "ellipse" },
    ],
  },
  {
    id: "lasso",
    picks: [
      { id: "lasso-free", tool: "lasso", label: "Lasso Select", key: "L", icon: "lasso", lassoMode: "free" },
      { id: "lasso-polygon", tool: "lasso", label: "Polygonal Lasso", key: "L", icon: "polygon", lassoMode: "polygon" },
    ],
  },
  { id: "wand", picks: [{ id: "wand", tool: "wand", label: "Magic Wand", key: "W", icon: "wand" }] },
  { id: "crop", picks: [{ id: "crop", tool: "crop", label: "Crop Tool", key: "C", icon: "crop" }] },
  { id: "eyedropper", picks: [{ id: "eyedropper", tool: "eyedropper", label: "Eyedropper", key: "I", icon: "eyedropper" }] },
  { id: "heal", picks: [{ id: "heal", tool: "heal", label: "Spot Healing Brush", key: "J", icon: "heal" }] },
  { id: "brush", picks: [{ id: "brush", tool: "brush", label: "Brush Tool", key: "B", icon: "brush" }] },
  { id: "clone", picks: [{ id: "clone", tool: "clone", label: "Clone Stamp", key: "S", icon: "clone" }] },
  { id: "eraser", picks: [{ id: "eraser", tool: "eraser", label: "Eraser Tool", key: "E", icon: "eraser" }] },
  {
    id: "fill",
    picks: [
      { id: "gradient", tool: "gradient", label: "Gradient Tool", key: "G", icon: "gradient" },
      { id: "bucket", tool: "bucket", label: "Paint Bucket", key: "G", icon: "bucket" },
    ],
  },
  {
    id: "blur",
    picks: [
      { id: "blur", tool: "blur", label: "Blur Tool", key: "R", icon: "blur" },
      { id: "sharpen", tool: "sharpen", label: "Sharpen Tool", key: "R", icon: "sharpen" },
    ],
  },
  { id: "text", picks: [{ id: "text", tool: "text", label: "Type Tool", key: "T", icon: "text" }] },
  { id: "pen", picks: [{ id: "pen", tool: "pen", label: "Pen", key: "P", icon: "pen" }] },
  {
    id: "shape",
    picks: [
      { id: "shape-rect", tool: "shape", label: "Rectangle", key: "U", icon: "shape", shapeType: "rect" },
      { id: "shape-ellipse", tool: "shape", label: "Ellipse", key: "U", icon: "shapeEllipse", shapeType: "ellipse" },
      { id: "shape-line", tool: "shape", label: "Line", key: "U", icon: "line", shapeType: "line" },
      { id: "shape-star", tool: "shape", label: "Star", key: "U", icon: "star", shapeType: "star" },
      { id: "shape-polygon", tool: "shape", label: "Polygon", key: "U", icon: "polygon", shapeType: "polygon" },
    ],
  },
  { id: "hand", picks: [{ id: "hand", tool: "hand", label: "Hand Tool", key: "H", icon: "hand" }] },
  { id: "zoom", picks: [{ id: "zoom", tool: "zoom", label: "Zoom Tool", key: "Z", icon: "zoom" }] },
];

export const ALL_TOOL_PICKS = TOOL_GROUPS.flatMap((g) => g.picks);

export function groupForTool(tool: ToolId): ToolGroup {
  return TOOL_GROUPS.find((g) => g.picks.some((p) => p.tool === tool)) ?? TOOL_GROUPS[0];
}

export function pickMatches(
  pick: ToolPick,
  tool: ToolId,
  marqueeMode: "rect" | "ellipse",
  lassoMode: "free" | "polygon",
  shapeType: ShapeType,
) {
  if (pick.tool !== tool) return false;
  if (pick.marqueeMode && pick.marqueeMode !== marqueeMode) return false;
  if (pick.lassoMode && pick.lassoMode !== lassoMode) return false;
  if (pick.shapeType && pick.shapeType !== shapeType) return false;
  return true;
}
