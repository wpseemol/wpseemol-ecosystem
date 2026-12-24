import * as ops from "@/lib/editor-ops";
import type { FilterName } from "@/types/editor";
import { ed, run, type MenuCtx } from "../context";
import { SEP, type MenuEntry } from "../types";

const f = (name: FilterName, value?: number) => run(() => void ed().applyFilter(name, value));

export function imageMenu(c: MenuCtx): MenuEntry[] {
  const noDoc = !c.doc;
  const raster = c.layer?.kind === "raster";
  return [
    {
      label: "Mode",
      children: [
        { label: "RGB Color", checked: true },
        { label: "Grayscale", disabled: !raster, action: f("grayscale") },
        SEP,
        { label: "8 Bits/Channel", checked: true },
      ],
    },
    SEP,
    {
      label: "Adjustments",
      disabled: !raster,
      children: [
        { label: "Adjustments Panel...", action: run(() => ed().setActiveFlyout("adjust")) },
        SEP,
        { label: "Brightness +20", action: f("brightness", 20) },
        { label: "Brightness -20", action: f("brightness", -20) },
        { label: "Contrast +20", action: f("contrast", 20) },
        { label: "Contrast -20", action: f("contrast", -20) },
        { label: "Hue +30°", action: f("hue", 30) },
        { label: "Saturation +25", action: f("saturation", 25) },
        SEP,
        { label: "Posterize", action: f("posterize", 4) },
        { label: "Threshold", action: f("threshold", 128) },
        { label: "Desaturate", shortcut: "Shift+Ctrl + U", action: f("grayscale") },
        { label: "Sepia", action: f("sepia") },
        { label: "Invert", shortcut: "Ctrl + I", action: f("invert") },
      ],
    },
    SEP,
    { label: "Auto Tone", shortcut: "Shift+Ctrl + L", disabled: !raster, action: f("autoTone") },
    { label: "Auto Contrast", shortcut: "Alt+Shift+Ctrl + L", disabled: !raster, action: f("autoContrast") },
    { label: "Auto Color", shortcut: "Shift+Ctrl + B", disabled: !raster, action: f("autoColor") },
    SEP,
    {
      label: "Reduce Colors",
      disabled: !raster,
      children: [2, 4, 8, 16].map((n) => ({ label: `${n} levels per channel`, action: f("posterize", n) })),
    },
    { label: "Vectorize Bitmap...", disabled: true },
    { label: "Wavelet Decompose", disabled: true },
    SEP,
    { label: "Canvas Size...", shortcut: "Alt+Ctrl + C", disabled: noDoc, action: () => ed().setActiveDialog({ kind: "canvasSize" }) },
    { label: "Image Size...", shortcut: "Alt+Ctrl + I", disabled: noDoc, action: () => ed().setActiveDialog({ kind: "imageSize" }) },
    {
      label: "Transform",
      disabled: noDoc,
      children: [
        { label: "Rotate 180°", action: () => ed().rotateCanvas("180") },
        { label: "Rotate 90° Clockwise", action: () => ed().rotateCanvas("90cw") },
        { label: "Rotate 90° Counter Clockwise", action: () => ed().rotateCanvas("90ccw") },
        SEP,
        { label: "Flip Horizontally", action: () => ed().rotateCanvas("fliph") },
        { label: "Flip Vertically", action: () => ed().rotateCanvas("flipv") },
      ],
    },
    { label: "Crop", disabled: !c.hasSelection, action: () => ed().cropToSelection() },
    { label: "Trim...", shortcut: "Ctrl + .", disabled: noDoc, action: () => ed().trimTransparentPixels() },
    { label: "Reveal All", disabled: noDoc, action: ops.revealAll },
    SEP,
    { label: "Duplicate", disabled: noDoc, action: () => void ops.duplicateDocument() },
    { label: "Apply Image...", disabled: true },
    SEP,
    { label: "Slices from Guides", disabled: !c.doc?.guides?.length, action: () => ed().slicesFromGuides() },
    { label: "Slice from Layer", disabled: !c.layer, action: () => ed().sliceFromActiveLayer() },
    SEP,
    { label: "Variables...", disabled: true },
  ];
}
