import { toggleFullscreen } from "@/lib/editor-ops";
import { ed, run, type MenuCtx } from "../context";
import { SEP, type MenuEntry } from "../types";

export function viewMenu(c: MenuCtx): MenuEntry[] {
  const v = c.view;
  const show = (label: string, key: keyof typeof v.show, shortcut?: string): MenuEntry => ({
    label,
    shortcut,
    checked: v.show[key],
    action: run(() => ed().toggleShow(key)),
  });
  const snap = (label: string, key: keyof typeof v.snapTo): MenuEntry => ({
    label,
    checked: v.snapTo[key],
    action: run(() => ed().toggleSnapTo(key)),
  });

  return [
    { label: "Zoom In", shortcut: "Ctrl + +", action: run(() => ed().zoomIn()) },
    { label: "Zoom Out", shortcut: "Ctrl + -", action: run(() => ed().zoomOut()) },
    { label: "Fit The Area", shortcut: "Ctrl + 0", action: run(() => ed().fitTheArea()) },
    { label: "Pixel to Pixel", shortcut: "Ctrl + 1", action: run(() => ed().pixelToPixel()) },
    { label: "Pattern Preview", checked: v.patternPreview, action: run(() => ed().togglePatternPreview()) },
    SEP,
    {
      label: "Mode",
      children: [
        { label: "Standard", checked: v.screenMode === "standard", action: () => ed().setScreenMode("standard") },
        { label: "Menu Bar Only", checked: v.screenMode === "menubar", action: run(() => ed().setScreenMode("menubar")) },
        { label: "Full Screen", action: toggleFullscreen },
      ],
    },
    SEP,
    { label: "Extras", shortcut: "Ctrl + H", checked: v.extras, action: run(() => ed().toggleExtras()) },
    {
      label: "Show",
      children: [
        show("Layer Edges", "layerEdges"),
        show("Selection Edges", "selectionEdges"),
        show("Target Path", "targetPath"),
        show("Guides", "guides"),
        show("Grid", "grid", "Ctrl + '"),
        show("Smart Guides", "smartGuides"),
        show("Slices", "slices"),
        SEP,
        { label: "All", action: run(() => ed().setAllShow(true)) },
        { label: "None", action: run(() => ed().setAllShow(false)) },
      ],
    },
    SEP,
    { label: "Rulers", shortcut: "Ctrl + R", checked: v.rulers, action: run(() => ed().toggleRulers()) },
    SEP,
    { label: "Snap", shortcut: "Ctrl + ;", checked: v.snap, action: run(() => ed().toggleSnap()) },
    {
      label: "Snap To",
      children: [
        snap("Guides", "guides"),
        snap("Grid", "grid"),
        snap("Layers", "layers"),
        snap("Document Bounds", "docBounds"),
        snap("Slices", "slices"),
      ],
    },
    SEP,
    { label: "Lock Guides", checked: v.lockGuides, action: run(() => ed().toggleLockGuides()) },
    { label: "Clear Guides", disabled: !!c.doc && !c.doc.guides?.length, action: run(() => ed().clearGuides()) },
    { label: "Add Guides...", action: run(() => ed().setActiveDialog({ kind: "addGuides" })) },
    { label: "Guides from Layer", action: run(() => ed().guidesFromActiveLayer()) },
    SEP,
    { label: "Clear Slices", disabled: !c.doc?.slices?.length, action: () => ed().clearSlices() },
  ];
}
