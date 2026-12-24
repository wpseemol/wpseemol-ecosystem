import * as ops from "@/lib/editor-ops";
import { ed, run, type MenuCtx } from "../context";
import { SEP, type MenuEntry } from "../types";

export function editMenu(c: MenuCtx): MenuEntry[] {
  const noLayer = !c.layer;
  return [
    { label: "Undo / Redo", disabled: !c.canUndo && !c.canRedo, action: ops.undoRedoToggle },
    { label: "Step Forward", shortcut: "Shift+Ctrl + Z", disabled: !c.canRedo, action: () => void ed().redo() },
    { label: "Step Backward", shortcut: "Ctrl + Z", disabled: !c.canUndo, action: () => void ed().undo() },
    SEP,
    { label: "Fade...", shortcut: "Shift+Ctrl + F", disabled: true },
    SEP,
    { label: "Cut", shortcut: "Ctrl + X", disabled: noLayer, action: ops.cut },
    { label: "Copy", shortcut: "Ctrl + C", disabled: noLayer, action: () => ed().copyLayer() },
    { label: "Copy Merged", shortcut: "Shift+Ctrl + C", disabled: true },
    { label: "Paste", shortcut: "Ctrl + V", disabled: !c.hasClipboard || !c.doc, action: () => ed().pasteLayer() },
    { label: "Clear", shortcut: "Delete", disabled: noLayer, action: ops.clearSelectionOrLayer },
    SEP,
    { label: "Fill...", shortcut: "Shift + F5", disabled: noLayer, action: () => ed().setActiveDialog({ kind: "fill" }) },
    { label: "Stroke...", disabled: !c.hasSelection, action: () => ed().setActiveDialog({ kind: "stroke" }) },
    SEP,
    { label: "Content-Aware Scale", disabled: true },
    { label: "Puppet Warp", disabled: true },
    { label: "Perspective Warp", disabled: true },
    {
      label: "Free Transform",
      shortcut: "Alt+Ctrl + T",
      checked: c.showTransform,
      action: run(() => {
        ed().setTool("move");
        ed().setToolOptions({ showTransform: true });
      }),
    },
    {
      label: "Transform",
      disabled: noLayer,
      children: [
        { label: "Rotate 180°", action: () => ed().rotateLayer(180) },
        { label: "Rotate 90° Clockwise", action: () => ed().rotateLayer(90) },
        { label: "Rotate 90° Counter Clockwise", action: () => ed().rotateLayer(-90) },
        SEP,
        { label: "Flip Horizontally", action: () => ed().flipLayer("h") },
        { label: "Flip Vertically", action: () => ed().flipLayer("v") },
      ],
    },
    {
      label: "Auto-Align",
      disabled: noLayer,
      children: [
        { label: "Left", action: () => ed().alignActiveLayer("left") },
        { label: "Center", action: () => ed().alignActiveLayer("center") },
        { label: "Right", action: () => ed().alignActiveLayer("right") },
        SEP,
        { label: "Top", action: () => ed().alignActiveLayer("top") },
        { label: "Middle", action: () => ed().alignActiveLayer("middle") },
        { label: "Bottom", action: () => ed().alignActiveLayer("bottom") },
      ],
    },
    { label: "Auto-Blend", disabled: true },
    SEP,
    { label: "Assign Profile", children: [{ label: "sRGB IEC61966-2.1", checked: true }] },
    { label: "Convert to Profile", children: [{ label: "sRGB IEC61966-2.1", checked: true }] },
    SEP,
    {
      label: "Define New",
      children: [
        { label: "Brush", disabled: true },
        { label: "Pattern", disabled: true },
        { label: "Shape", disabled: true },
      ],
    },
    { label: "Preset Manager...", disabled: true },
    { label: "Preferences...", shortcut: "Ctrl + K", action: () => ed().setActiveDialog({ kind: "preferences" }) },
    { label: "Keyboard Shortcuts...", action: () => ed().setActiveDialog({ kind: "shortcuts" }) },
  ];
}
