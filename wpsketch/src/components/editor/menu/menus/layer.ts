import * as ops from "@/lib/editor-ops";
import type { FilterName, LayerEffect } from "@/types/editor";
import { ed, run, type MenuCtx } from "../context";
import { SEP, type MenuEntry } from "../types";

type EffectKey = keyof LayerEffect;

const EFFECT_DEFAULTS: Required<LayerEffect> = {
  dropShadow: { enabled: true, color: "#000000", blur: 16, offsetX: 0, offsetY: 8, opacity: 0.55 },
  stroke: { enabled: true, color: "#1b63ff", width: 3 },
  outerGlow: { enabled: true, color: "#1b63ff", blur: 24, opacity: 0.7 },
};

function toggleEffect(key: EffectKey) {
  const s = ed();
  const doc = s.activeDocument();
  const layer = doc?.layers.find((l) => l.id === doc.activeLayerId);
  if (!layer) return;
  const cur = layer.effects[key];
  const next = cur ? { ...cur, enabled: !cur.enabled } : EFFECT_DEFAULTS[key];
  s.updateLayer(layer.id, { effects: { ...layer.effects, [key]: next } });
  void s.pushHistory("Layer style");
}

const adjust = (name: FilterName, value?: number) => () => void ed().applyFilter(name, value);

export function layerMenu(c: MenuCtx): MenuEntry[] {
  const noLayer = !c.layer;
  const fx = c.layer?.effects ?? {};
  const hasFx = !!(fx.dropShadow?.enabled || fx.stroke?.enabled || fx.outerGlow?.enabled);
  const isText = c.layer?.kind === "text";
  const raster = c.layer?.kind === "raster";
  const last = c.layerIdx < 0 || c.layerIdx >= c.layerCount - 1;
  const first = c.layerIdx <= 0;
  const textCenter = () => {
    const d = ed().activeDocument();
    return { x: Math.round((d?.width ?? 400) / 2 - 80), y: Math.round((d?.height ?? 300) / 2 - 20) };
  };

  return [
    {
      label: "New",
      children: [
        { label: "Layer", shortcut: "Shift+Ctrl + N", action: run(() => ed().addRasterLayer()) },
        { label: "Layer via Copy", shortcut: "Ctrl + J", disabled: noLayer, action: () => ed().duplicateLayer() },
        { label: "Group", action: run(() => ed().addGroup()) },
      ],
    },
    { label: "Duplicate Layer", disabled: noLayer, action: () => ed().duplicateLayer() },
    {
      label: "Duplicate Into ...",
      disabled: noLayer || c.otherDocs.length === 0,
      children: c.otherDocs.map((d) => ({ label: d.name, action: () => ops.duplicateInto(d.id) })),
    },
    { label: "Delete", disabled: noLayer || c.layerCount <= 1, action: () => ed().deleteLayer() },
    SEP,
    {
      label: "Text",
      children: [
        { label: "New Text Layer...", action: run(() => ed().setActiveDialog({ kind: "textPrompt", ...textCenter() })) },
        {
          label: "Edit Text...",
          disabled: !isText,
          action: () =>
            c.layer?.text &&
            ed().setActiveDialog({ kind: "textPrompt", x: c.layer.x, y: c.layer.y, layerId: c.layer.id, initial: c.layer.text.content }),
        },
        { label: "Rasterize Text", disabled: !isText, action: ops.rasterizeActiveLayer },
      ],
    },
    {
      label: "Layer Style",
      disabled: noLayer,
      children: [
        { label: "Blending Options...", action: run(() => ed().setActiveFlyout("style")) },
        SEP,
        { label: "Drop Shadow", checked: !!fx.dropShadow?.enabled, action: () => toggleEffect("dropShadow") },
        { label: "Stroke", checked: !!fx.stroke?.enabled, action: () => toggleEffect("stroke") },
        { label: "Outer Glow", checked: !!fx.outerGlow?.enabled, action: () => toggleEffect("outerGlow") },
        SEP,
        {
          label: "Clear Layer Style",
          disabled: !hasFx,
          action: () => {
            if (!c.layer) return;
            ed().updateLayer(c.layer.id, { effects: {} });
            void ed().pushHistory("Clear layer style");
          },
        },
      ],
    },
    SEP,
    {
      label: "New Fill Layer",
      disabled: !c.doc,
      children: [
        { label: "Solid Color", action: () => ops.newFillLayer("solid") },
        { label: "Gradient", action: () => ops.newFillLayer("gradient") },
        { label: "Pattern", action: () => ops.newFillLayer("pattern") },
      ],
    },
    {
      label: "New Adjustment Layer",
      disabled: !raster,
      children: [
        { label: "Brightness/Contrast...", action: run(() => ed().setActiveFlyout("adjust")) },
        { label: "Hue/Saturation...", action: run(() => ed().setActiveFlyout("adjust")) },
        SEP,
        { label: "Invert", action: adjust("invert") },
        { label: "Black & White", action: adjust("grayscale") },
        { label: "Posterize", action: adjust("posterize", 4) },
        { label: "Threshold", action: adjust("threshold", 128) },
      ],
    },
    SEP,
    { label: "Raster Mask", disabled: true, children: [] },
    { label: "Vector Mask", disabled: true, children: [] },
    { label: "Clipping Mask", shortcut: "Alt+Ctrl + G", disabled: true },
    SEP,
    { label: "Smart Object", disabled: true, children: [] },
    SEP,
    { label: "Rasterize", disabled: !ops.canRasterize(), action: ops.rasterizeActiveLayer },
    { label: "Rasterize Layer Style", disabled: true },
    SEP,
    { label: "Group Layers", shortcut: "Ctrl + G", disabled: noLayer || c.layer?.kind === "group", action: ops.groupActiveLayer },
    SEP,
    {
      label: "Arrange",
      disabled: noLayer,
      children: [
        { label: "Bring to Front", shortcut: "Shift+Ctrl + ]", disabled: first, action: () => ed().arrangeLayer("front") },
        { label: "Bring Forward", shortcut: "Ctrl + ]", disabled: first, action: () => ed().arrangeLayer("forward") },
        { label: "Send Backward", shortcut: "Ctrl + [", disabled: last, action: () => ed().arrangeLayer("backward") },
        { label: "Send to Back", shortcut: "Shift+Ctrl + [", disabled: last, action: () => ed().arrangeLayer("back") },
      ],
    },
    { label: "Combine Shapes", disabled: true, children: [] },
    SEP,
    { label: "Animation", disabled: true, children: [] },
    SEP,
    { label: "Merge Down", shortcut: "Ctrl + E", disabled: last, action: () => ed().mergeDown() },
    { label: "Flatten Image", disabled: c.layerCount <= 1, action: () => ed().flattenImage() },
    { label: "Defringe", disabled: true },
    SEP,
    { label: "Rename Layer...", disabled: noLayer, action: () => ed().setActiveDialog({ kind: "renameLayer" }) },
  ];
}
