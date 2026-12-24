"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { useTheme } from "@/components/ThemeProvider";
import { FlairButton } from "@/components/FlairButton";
import { Logo } from "@/components/Logo";
import { flattenDocument } from "@/engine/canvasRenderer";
import { downloadBlob, exportDocument } from "@/lib/exportDocument";
import { signInKeepingWork } from "@/lib/sketch-cloud";
import { useEditorStore } from "@/store/useEditorStore";
import { Icon } from "./icons";
import { TOOLS } from "./LeftToolbar";

export type MenuKey =
  | "File"
  | "Edit"
  | "Image"
  | "Layer"
  | "Select"
  | "Filter"
  | "View"
  | "Window"
  | "More"
  | null;

export type MenuActionItem = {
  type?: "item";
  label: string;
  shortcut?: string;
  checked?: boolean;
  disabled?: boolean;
  danger?: boolean;
  keepOpen?: boolean;
  action?: () => void;
  children?: MenuEntry[];
};

export type MenuSeparator = {
  type: "separator";
};

export type MenuEntry = MenuActionItem | MenuSeparator;

export type EditorMenu = {
  key: Exclude<MenuKey, null>;
  items: MenuEntry[];
};

function printActiveDocument() {
  const doc = useEditorStore.getState().activeDocument();
  if (!doc) return;
  const dataUrl = flattenDocument(doc).toDataURL("image/png");
  const w = window.open("", "_blank", "width=900,height=700");
  if (!w) return;
  const safeTitle = doc.name.replace(/[<>&"]/g, "");
  w.document.write(
    `<!doctype html><html><head><title>${safeTitle}</title><style>html,body{margin:0;height:100%;display:grid;place-items:center;background:#fff}img{max-width:100%;max-height:100%;object-fit:contain}@media print{body{margin:0}}</style></head><body><img src="${dataUrl}" alt="${safeTitle}" onload="window.focus();window.print();"/></body></html>`,
  );
  w.document.close();
}

/** Menu bar items, shared by the desktop menu bar and the phone menu sheet. */
export function useEditorMenus(): EditorMenu[] {
  const { theme, setTheme } = useTheme();

  const screen = useEditorStore((s) => s.screen);
  const setScreen = useEditorStore((s) => s.setScreen);
  const ensureEditorOpen = useEditorStore((s) => s.ensureEditorOpen);
  const doc = useEditorStore((s) =>
    s.documents.find((d) => d.id === s.activeDocumentId) ?? null,
  );
  const docCount = useEditorStore((s) => s.documents.length);
  const historyIndex = useEditorStore((s) => s.historyIndex);
  const historyLen = useEditorStore((s) => s.history.length);
  const clipboard = useEditorStore((s) => s.clipboard);
  const lastSelection = useEditorStore((s) => s.lastSelection);
  const lastFilter = useEditorStore((s) => s.lastFilter);
  const cropBox = useEditorStore((s) => s.cropBox);
  const showTransform = useEditorStore((s) => s.toolOptions.showTransform);

  const view = useEditorStore((s) => s.view);
  const toggleExtras = useEditorStore((s) => s.toggleExtras);
  const toggleShow = useEditorStore((s) => s.toggleShow);
  const setAllShow = useEditorStore((s) => s.setAllShow);
  const toggleRulers = useEditorStore((s) => s.toggleRulers);
  const toggleSnap = useEditorStore((s) => s.toggleSnap);
  const toggleSnapTo = useEditorStore((s) => s.toggleSnapTo);
  const toggleLockGuides = useEditorStore((s) => s.toggleLockGuides);
  const togglePatternPreview = useEditorStore((s) => s.togglePatternPreview);
  const setScreenMode = useEditorStore((s) => s.setScreenMode);

  const zoomIn = useEditorStore((s) => s.zoomIn);
  const zoomOut = useEditorStore((s) => s.zoomOut);
  const fitTheArea = useEditorStore((s) => s.fitTheArea);
  const pixelToPixel = useEditorStore((s) => s.pixelToPixel);

  const clearGuides = useEditorStore((s) => s.clearGuides);
  const guidesFromActiveLayer = useEditorStore((s) => s.guidesFromActiveLayer);
  const slicesFromGuides = useEditorStore((s) => s.slicesFromGuides);
  const sliceFromActiveLayer = useEditorStore((s) => s.sliceFromActiveLayer);
  const clearSlices = useEditorStore((s) => s.clearSlices);

  const setNewProjectOpen = useEditorStore((s) => s.setNewProjectOpen);
  const openExportAs = useEditorStore((s) => s.openExportAs);
  const setCloudDialog = useEditorStore((s) => s.setCloudDialog);
  const setActiveDialog = useEditorStore((s) => s.setActiveDialog);
  const closeDocument = useEditorStore((s) => s.closeDocument);
  const closeAllDocuments = useEditorStore((s) => s.closeAllDocuments);

  const undo = useEditorStore((s) => s.undo);
  const redo = useEditorStore((s) => s.redo);
  const copyLayer = useEditorStore((s) => s.copyLayer);
  const pasteLayer = useEditorStore((s) => s.pasteLayer);
  const deleteSelectionPixels = useEditorStore((s) => s.deleteSelectionPixels);
  const fillActiveLayer = useEditorStore((s) => s.fillActiveLayer);
  const rotateLayer = useEditorStore((s) => s.rotateLayer);
  const flipLayer = useEditorStore((s) => s.flipLayer);
  const setTool = useEditorStore((s) => s.setTool);
  const setToolOptions = useEditorStore((s) => s.setToolOptions);

  const applyFilter = useEditorStore((s) => s.applyFilter);
  const repeatLastFilter = useEditorStore((s) => s.repeatLastFilter);
  const rotateCanvas = useEditorStore((s) => s.rotateCanvas);
  const cropToSelection = useEditorStore((s) => s.cropToSelection);
  const trimTransparentPixels = useEditorStore((s) => s.trimTransparentPixels);

  const addRasterLayer = useEditorStore((s) => s.addRasterLayer);
  const addGroup = useEditorStore((s) => s.addGroup);
  const duplicateLayer = useEditorStore((s) => s.duplicateLayer);
  const deleteLayer = useEditorStore((s) => s.deleteLayer);
  const arrangeLayer = useEditorStore((s) => s.arrangeLayer);
  const mergeDown = useEditorStore((s) => s.mergeDown);
  const flattenImage = useEditorStore((s) => s.flattenImage);
  const updateLayer = useEditorStore((s) => s.updateLayer);
  const pushHistory = useEditorStore((s) => s.pushHistory);

  const selectAll = useEditorStore((s) => s.selectAll);
  const clearSelection = useEditorStore((s) => s.clearSelection);
  const reselect = useEditorStore((s) => s.reselect);
  const selectLayerBounds = useEditorStore((s) => s.selectLayerBounds);
  const modifySelection = useEditorStore((s) => s.modifySelection);

  const activeFlyout = useEditorStore((s) => s.activeFlyout);
  const setActiveFlyout = useEditorStore((s) => s.setActiveFlyout);
  const topTab = useEditorStore((s) => s.topTab);
  const setTopTab = useEditorStore((s) => s.setTopTab);
  const layerTab = useEditorStore((s) => s.layerTab);
  const setLayerTab = useEditorStore((s) => s.setLayerTab);
  const panelsHidden = useEditorStore((s) => s.panelsHidden);
  const setPanelsHidden = useEditorStore((s) => s.setPanelsHidden);
  const panelsCollapsed = useEditorStore((s) => s.panelsCollapsed);
  const togglePanel = useEditorStore((s) => s.togglePanel);
  const resetPanels = useEditorStore((s) => s.resetPanels);
  const adCollapsed = useEditorStore((s) => s.adCollapsed);
  const setAdCollapsed = useEditorStore((s) => s.setAdCollapsed);

  const activeLayer = doc?.layers.find((l) => l.id === doc.activeLayerId) ?? null;
  const activeIdx = doc ? doc.layers.findIndex((l) => l.id === doc.activeLayerId) : -1;
  const guidesCount = doc?.guides?.length ?? 0;
  const slicesCount = doc?.slices?.length ?? 0;
  const hasSelection = !!doc && doc.selection.kind !== "none";
  const hasAnyEffect = Boolean(
    activeLayer &&
      (activeLayer.effects.dropShadow?.enabled ||
        activeLayer.effects.stroke?.enabled ||
        activeLayer.effects.outerGlow?.enabled),
  );

  const inEditor = (fn: () => void) => () => {
    ensureEditorOpen();
    fn();
  };

  const toggleEffect = (type: "dropShadow" | "stroke" | "outerGlow") => {
    ensureEditorOpen();
    const curDoc = useEditorStore.getState().activeDocument();
    const layer = curDoc?.layers.find((l) => l.id === curDoc.activeLayerId);
    if (!layer) return;
    const cur = layer.effects;
    const next =
      type === "dropShadow"
        ? {
            ...cur,
            dropShadow: cur.dropShadow
              ? { ...cur.dropShadow, enabled: !cur.dropShadow.enabled }
              : { enabled: true, color: "#000000", blur: 16, offsetX: 0, offsetY: 8, opacity: 0.55 },
          }
        : type === "stroke"
          ? {
              ...cur,
              stroke: cur.stroke
                ? { ...cur.stroke, enabled: !cur.stroke.enabled }
                : { enabled: true, color: "#1b63ff", width: 3 },
            }
          : {
              ...cur,
              outerGlow: cur.outerGlow
                ? { ...cur.outerGlow, enabled: !cur.outerGlow.enabled }
                : { enabled: true, color: "#1b63ff", blur: 24, opacity: 0.7 },
            };
    updateLayer(layer.id, { effects: next });
    void pushHistory("Layer style");
  };

  const site = (
    process.env.NEXT_PUBLIC_WPSEEMOL_URL || "https://www.wpseemol.site"
  ).replace(/\/+$/, "");

  return [
    {
      key: "File",
      items: [
        { label: "New…", shortcut: "Alt + Ctrl + N", action: () => setNewProjectOpen(true) },
        {
          label: "Open…",
          shortcut: "Ctrl + O",
          action: () => document.getElementById("ps-global-open-input")?.click(),
        },
        {
          label: "Open & Place…",
          action: () => document.getElementById("ps-global-place-input")?.click(),
        },
        { label: "Open from Cloud…", action: () => setCloudDialog("open") },
        { type: "separator" },
        {
          label: "Save to Cloud…",
          shortcut: "Ctrl + S",
          action: inEditor(() => setCloudDialog("save")),
        },
        {
          label: "Save as WPPSD",
          action: inEditor(() => {
            const cur = useEditorStore.getState().activeDocument();
            if (!cur) return;
            void exportDocument(cur, "wppsd").then((blob) => {
              const base = cur.name.replace(/\.[^.]+$/, "") || "project";
              downloadBlob(blob, `${base}.wppsd`);
            });
          }),
        },
        {
          label: "Export As",
          children: [
            { label: "PNG", action: inEditor(() => openExportAs("png")) },
            { label: "JPG", action: inEditor(() => openExportAs("jpg")) },
            { label: "WEBP", action: inEditor(() => openExportAs("webp")) },
            { label: "PDF", action: inEditor(() => openExportAs("pdf")) },
            { label: "JSON Project", action: inEditor(() => openExportAs("json")) },
            { type: "separator" },
            {
              label: "More Formats…",
              shortcut: "Shift + Ctrl + S",
              action: inEditor(() => openExportAs("png")),
            },
          ],
        },
        { type: "separator" },
        {
          label: "File Info…",
          action: inEditor(() => setActiveDialog({ kind: "fileInfo" })),
        },
        {
          label: "Print…",
          shortcut: "Ctrl + P",
          action: inEditor(printActiveDocument),
        },
        { type: "separator" },
        {
          label: screen === "hub" ? "Return to Canvas" : "Home Hub",
          action: () => (screen === "hub" ? ensureEditorOpen() : setScreen("hub")),
        },
        {
          label: "Close",
          shortcut: "Ctrl + W",
          disabled: !doc,
          action: () => doc && closeDocument(doc.id),
        },
        {
          label: "Close All",
          disabled: docCount === 0,
          danger: true,
          action: () => closeAllDocuments(),
        },
      ],
    },
    {
      key: "Edit",
      items: [
        {
          label: "Undo",
          shortcut: "Ctrl + Z",
          disabled: historyIndex <= 0,
          action: () => void undo(),
        },
        {
          label: "Redo",
          shortcut: "Shift + Ctrl + Z",
          disabled: historyIndex >= historyLen - 1,
          action: () => void redo(),
        },
        { type: "separator" },
        {
          label: "Copy Layer",
          shortcut: "Ctrl + C",
          action: inEditor(() => copyLayer()),
        },
        {
          label: "Paste Layer",
          shortcut: "Ctrl + V",
          disabled: !clipboard,
          action: inEditor(() => pasteLayer()),
        },
        {
          label: "Duplicate Layer",
          shortcut: "Ctrl + J",
          action: inEditor(() => duplicateLayer()),
        },
        {
          label: hasSelection ? "Clear Selection Pixels" : "Delete Active Layer",
          shortcut: "Del",
          danger: true,
          action: inEditor(() =>
            useEditorStore.getState().activeDocument()?.selection.kind !== "none"
              ? deleteSelectionPixels()
              : deleteLayer(),
          ),
        },
        { type: "separator" },
        {
          label: "Fill",
          children: [
            {
              label: "Foreground Color",
              action: inEditor(() => fillActiveLayer(useEditorStore.getState().foreground)),
            },
            {
              label: "Background Color",
              action: inEditor(() => fillActiveLayer(useEditorStore.getState().background)),
            },
            { type: "separator" },
            { label: "White", action: inEditor(() => fillActiveLayer("#ffffff")) },
            { label: "50% Gray", action: inEditor(() => fillActiveLayer("#808080")) },
            { label: "Black", action: inEditor(() => fillActiveLayer("#000000")) },
          ],
        },
        {
          label: "Free Transform",
          shortcut: "Ctrl + T",
          checked: showTransform,
          action: inEditor(() => {
            setTool("move");
            setToolOptions({ showTransform: !showTransform });
          }),
        },
        {
          label: "Transform",
          children: [
            { label: "Rotate 90° CW", action: inEditor(() => rotateLayer(90)) },
            { label: "Rotate 90° CCW", action: inEditor(() => rotateLayer(-90)) },
            { label: "Rotate 180°", action: inEditor(() => rotateLayer(180)) },
            { type: "separator" },
            { label: "Flip Horizontally", action: inEditor(() => flipLayer("h")) },
            { label: "Flip Vertically", action: inEditor(() => flipLayer("v")) },
          ],
        },
      ],
    },
    {
      key: "Image",
      items: [
        {
          label: "Adjustments",
          children: [
            {
              label: "Adjustments Panel…",
              action: inEditor(() => setActiveFlyout("adjust")),
            },
            { type: "separator" },
            { label: "Brightness +20", action: inEditor(() => void applyFilter("brightness", 20)) },
            { label: "Brightness -20", action: inEditor(() => void applyFilter("brightness", -20)) },
            { label: "Contrast +20", action: inEditor(() => void applyFilter("contrast", 20)) },
            { label: "Contrast -20", action: inEditor(() => void applyFilter("contrast", -20)) },
            { label: "Hue +30°", action: inEditor(() => void applyFilter("hue", 30)) },
            { label: "Saturation +25", action: inEditor(() => void applyFilter("saturation", 25)) },
            { type: "separator" },
            { label: "Desaturate / Grayscale", action: inEditor(() => void applyFilter("grayscale")) },
            { label: "Invert", shortcut: "Ctrl + I", action: inEditor(() => void applyFilter("invert")) },
          ],
        },
        { type: "separator" },
        {
          label: "Canvas Size…",
          shortcut: "Alt + Ctrl + C",
          action: inEditor(() => setActiveDialog({ kind: "canvasSize" })),
        },
        {
          label: "Image Size…",
          shortcut: "Alt + Ctrl + I",
          action: inEditor(() => setActiveDialog({ kind: "imageSize" })),
        },
        {
          label: "Transform",
          children: [
            { label: "Rotate 90° CW", action: inEditor(() => rotateCanvas("90cw")) },
            { label: "Rotate 90° CCW", action: inEditor(() => rotateCanvas("90ccw")) },
            { label: "Rotate 180°", action: inEditor(() => rotateCanvas("180")) },
            { type: "separator" },
            { label: "Flip Horizontally", action: inEditor(() => rotateCanvas("fliph")) },
            { label: "Flip Vertically", action: inEditor(() => rotateCanvas("flipv")) },
          ],
        },
        { type: "separator" },
        {
          label: "Crop",
          disabled: (!doc || doc.selection.kind !== "rect") && !cropBox,
          action: inEditor(() => cropToSelection()),
        },
        {
          label: "Trim Transparent Pixels",
          action: inEditor(() => trimTransparentPixels()),
        },
        { type: "separator" },
        {
          label: "Slices from Guides",
          disabled: guidesCount === 0,
          action: inEditor(() => slicesFromGuides()),
        },
        {
          label: "Slice from Layer",
          action: inEditor(() => sliceFromActiveLayer()),
        },
      ],
    },
    {
      key: "Layer",
      items: [
        {
          label: "New",
          children: [
            {
              label: "Layer",
              shortcut: "Shift + Ctrl + N",
              action: inEditor(() => addRasterLayer()),
            },
            { label: "Folder", action: inEditor(() => addGroup()) },
          ],
        },
        {
          label: "Duplicate Layer",
          shortcut: "Ctrl + J",
          action: inEditor(() => duplicateLayer()),
        },
        {
          label: "Rename Layer…",
          action: inEditor(() => setActiveDialog({ kind: "renameLayer" })),
        },
        {
          label: "Delete",
          danger: true,
          disabled: !!doc && doc.layers.length <= 1,
          action: inEditor(() => deleteLayer()),
        },
        { type: "separator" },
        {
          label: "Layer Style",
          children: [
            {
              label: "Blending Options…",
              action: inEditor(() => setActiveFlyout("style")),
            },
            { type: "separator" },
            {
              label: "Drop Shadow",
              checked: !!activeLayer?.effects.dropShadow?.enabled,
              action: () => toggleEffect("dropShadow"),
            },
            {
              label: "Stroke",
              checked: !!activeLayer?.effects.stroke?.enabled,
              action: () => toggleEffect("stroke"),
            },
            {
              label: "Outer Glow",
              checked: !!activeLayer?.effects.outerGlow?.enabled,
              action: () => toggleEffect("outerGlow"),
            },
            { type: "separator" },
            {
              label: "Clear Layer Style",
              disabled: !hasAnyEffect,
              action: inEditor(() => {
                if (!activeLayer) return;
                updateLayer(activeLayer.id, { effects: {} });
                void pushHistory("Clear layer style");
              }),
            },
          ],
        },
        {
          label: "Arrange",
          children: [
            {
              label: "Bring to Front",
              disabled: activeIdx <= 0,
              action: inEditor(() => arrangeLayer("front")),
            },
            {
              label: "Bring Forward",
              shortcut: "Ctrl + ]",
              disabled: activeIdx <= 0,
              action: inEditor(() => arrangeLayer("forward")),
            },
            {
              label: "Send Backward",
              shortcut: "Ctrl + [",
              disabled: !doc || activeIdx < 0 || activeIdx >= doc.layers.length - 1,
              action: inEditor(() => arrangeLayer("backward")),
            },
            {
              label: "Send to Back",
              disabled: !doc || activeIdx < 0 || activeIdx >= doc.layers.length - 1,
              action: inEditor(() => arrangeLayer("back")),
            },
          ],
        },
        { type: "separator" },
        {
          label: "Merge Down",
          shortcut: "Ctrl + E",
          disabled: !doc || activeIdx < 0 || activeIdx >= doc.layers.length - 1,
          action: inEditor(() => mergeDown()),
        },
        {
          label: "Flatten Image",
          disabled: !!doc && doc.layers.length <= 1,
          action: inEditor(() => flattenImage()),
        },
      ],
    },
    {
      key: "Select",
      items: [
        {
          label: "All",
          shortcut: "Ctrl + A",
          action: inEditor(() => selectAll()),
        },
        {
          label: "Deselect",
          shortcut: "Ctrl + D",
          disabled: !hasSelection,
          action: () => clearSelection(),
        },
        {
          label: "Reselect",
          shortcut: "Shift + Ctrl + D",
          disabled: !lastSelection,
          action: inEditor(() => reselect()),
        },
        { type: "separator" },
        {
          label: "Select Layer Pixels",
          action: inEditor(() => selectLayerBounds()),
        },
        {
          label: "Modify",
          children: [
            {
              label: "Expand 8 px",
              disabled: !hasSelection,
              action: inEditor(() => modifySelection(8)),
            },
            {
              label: "Expand 24 px",
              disabled: !hasSelection,
              action: inEditor(() => modifySelection(24)),
            },
            {
              label: "Contract 8 px",
              disabled: !hasSelection,
              action: inEditor(() => modifySelection(-8)),
            },
          ],
        },
      ],
    },
    {
      key: "Filter",
      items: [
        {
          label: lastFilter ? `Last Filter (${lastFilter.name})` : "Last Filter",
          shortcut: "Alt + Ctrl + F",
          disabled: !lastFilter,
          action: inEditor(() => void repeatLastFilter()),
        },
        { type: "separator" },
        {
          label: "Blur",
          children: [
            { label: "Gaussian Blur", action: inEditor(() => void applyFilter("blur", 4)) },
            { label: "Strong Blur", action: inEditor(() => void applyFilter("blur", 12)) },
          ],
        },
        {
          label: "Sharpen",
          children: [
            { label: "Sharpen", action: inEditor(() => void applyFilter("sharpen", 1)) },
            { label: "Strong Sharpen", action: inEditor(() => void applyFilter("sharpen", 2)) },
          ],
        },
        {
          label: "Stylize",
          children: [
            { label: "Sepia", action: inEditor(() => void applyFilter("sepia")) },
            { label: "Vignette", action: inEditor(() => void applyFilter("vignette", 0.55)) },
            { label: "Grayscale", action: inEditor(() => void applyFilter("grayscale")) },
            { label: "Invert", action: inEditor(() => void applyFilter("invert")) },
          ],
        },
      ],
    },
    {
      key: "View",
      items: [
        { label: "Zoom In", shortcut: "Ctrl + +", action: inEditor(() => zoomIn()) },
        { label: "Zoom Out", shortcut: "Ctrl + -", action: inEditor(() => zoomOut()) },
        { label: "Fit The Area", shortcut: "Ctrl + 0", action: inEditor(() => fitTheArea()) },
        { label: "Pixel to Pixel", shortcut: "Ctrl + 1", action: inEditor(() => pixelToPixel()) },
        {
          label: "Pattern Preview",
          checked: view.patternPreview,
          action: inEditor(() => togglePatternPreview()),
        },
        { type: "separator" },
        {
          label: "Mode",
          children: [
            {
              label: "Standard",
              checked: view.screenMode === "standard",
              action: () => {
                setScreenMode("standard");
                if (typeof document !== "undefined" && document.fullscreenElement) {
                  void document.exitFullscreen();
                }
              },
            },
            {
              label: "Menu Bar Only",
              checked: view.screenMode === "menubar",
              action: inEditor(() => setScreenMode("menubar")),
            },
            {
              label: "Full Screen",
              checked: typeof document !== "undefined" && !!document.fullscreenElement,
              action: () => {
                if (typeof document === "undefined") return;
                if (!document.fullscreenElement) {
                  void document.documentElement.requestFullscreen();
                } else {
                  void document.exitFullscreen();
                }
              },
            },
            { type: "separator" },
            {
              label: "Dark Theme",
              checked: theme === "dark",
              action: () => setTheme("dark"),
            },
            {
              label: "Light Theme",
              checked: theme === "light",
              action: () => setTheme("light"),
            },
          ],
        },
        { type: "separator" },
        {
          label: "Extras",
          shortcut: "Ctrl + H",
          checked: view.extras,
          action: inEditor(() => toggleExtras()),
        },
        {
          label: "Show",
          children: [
            {
              label: "Layer Edges",
              checked: view.show.layerEdges,
              action: inEditor(() => toggleShow("layerEdges")),
            },
            {
              label: "Selection Edges",
              checked: view.show.selectionEdges,
              action: inEditor(() => toggleShow("selectionEdges")),
            },
            {
              label: "Target Path",
              checked: view.show.targetPath,
              action: inEditor(() => toggleShow("targetPath")),
            },
            {
              label: "Guides",
              checked: view.show.guides,
              action: inEditor(() => toggleShow("guides")),
            },
            {
              label: "Grid",
              shortcut: "Ctrl + '",
              checked: view.show.grid,
              action: inEditor(() => toggleShow("grid")),
            },
            {
              label: "Smart Guides",
              checked: view.show.smartGuides,
              action: inEditor(() => toggleShow("smartGuides")),
            },
            {
              label: "Slices",
              checked: view.show.slices,
              action: inEditor(() => toggleShow("slices")),
            },
            { type: "separator" },
            { label: "All", action: inEditor(() => setAllShow(true)) },
            { label: "None", action: inEditor(() => setAllShow(false)) },
          ],
        },
        { type: "separator" },
        {
          label: "Rulers",
          shortcut: "Ctrl + R",
          checked: view.rulers,
          action: inEditor(() => toggleRulers()),
        },
        { type: "separator" },
        {
          label: "Snap",
          checked: view.snap,
          action: inEditor(() => toggleSnap()),
        },
        {
          label: "Snap To",
          children: [
            {
              label: "Guides",
              checked: view.snapTo.guides,
              action: inEditor(() => toggleSnapTo("guides")),
            },
            {
              label: "Grid",
              checked: view.snapTo.grid,
              action: inEditor(() => toggleSnapTo("grid")),
            },
            {
              label: "Layers",
              checked: view.snapTo.layers,
              action: inEditor(() => toggleSnapTo("layers")),
            },
            {
              label: "Document Bounds",
              checked: view.snapTo.docBounds,
              action: inEditor(() => toggleSnapTo("docBounds")),
            },
            {
              label: "Slices",
              checked: view.snapTo.slices,
              action: inEditor(() => toggleSnapTo("slices")),
            },
          ],
        },
        { type: "separator" },
        {
          label: "Lock Guides",
          checked: view.lockGuides,
          action: inEditor(() => toggleLockGuides()),
        },
        {
          label: "Clear Guides",
          disabled: !!doc && guidesCount === 0,
          action: inEditor(() => clearGuides()),
        },
        {
          label: "Add Guides...",
          action: inEditor(() => setActiveDialog({ kind: "addGuides" })),
        },
        {
          label: "Guides from Layer",
          action: inEditor(() => guidesFromActiveLayer()),
        },
        { type: "separator" },
        {
          label: "Clear Slices",
          disabled: slicesCount === 0,
          action: inEditor(() => clearSlices()),
        },
      ],
    },
    {
      key: "Window",
      items: [
        {
          label: "Workspace",
          children: [
            { label: "Reset All Panels", action: inEditor(() => resetPanels()) },
            {
              label: "Hide Panels",
              shortcut: "Tab",
              checked: panelsHidden,
              action: inEditor(() => setPanelsHidden(!panelsHidden)),
            },
            {
              label: "Ads Column",
              checked: !adCollapsed,
              action: () => setAdCollapsed(!adCollapsed),
            },
          ],
        },
        { type: "separator" },
        {
          label: "Adjustments",
          checked: screen === "editor" && activeFlyout === "adjust",
          action: inEditor(() =>
            setActiveFlyout(activeFlyout === "adjust" ? null : "adjust"),
          ),
        },
        {
          label: "Brush",
          checked: screen === "editor" && activeFlyout === "brush",
          action: inEditor(() =>
            setActiveFlyout(activeFlyout === "brush" ? null : "brush"),
          ),
        },
        {
          label: "Channels",
          checked: screen === "editor" && !panelsHidden && !panelsCollapsed.layers && layerTab === "channels",
          action: inEditor(() => {
            setPanelsHidden(false);
            if (panelsCollapsed.layers) togglePanel("layers");
            setLayerTab("channels");
          }),
        },
        {
          label: "Character",
          checked: screen === "editor" && activeFlyout === "character",
          action: inEditor(() =>
            setActiveFlyout(activeFlyout === "character" ? null : "character"),
          ),
        },
        {
          label: "History",
          checked: screen === "editor" && !panelsHidden && !panelsCollapsed.history && topTab === "history",
          action: inEditor(() => {
            setPanelsHidden(false);
            if (panelsCollapsed.history) togglePanel("history");
            setTopTab("history");
          }),
        },
        {
          label: "Info",
          checked: screen === "editor" && activeFlyout === "info",
          action: inEditor(() =>
            setActiveFlyout(activeFlyout === "info" ? null : "info"),
          ),
        },
        {
          label: "Layer Style",
          checked: screen === "editor" && activeFlyout === "style",
          action: inEditor(() =>
            setActiveFlyout(activeFlyout === "style" ? null : "style"),
          ),
        },
        {
          label: "Layers",
          shortcut: "F7",
          checked: screen === "editor" && !panelsHidden && !panelsCollapsed.layers && layerTab === "layers",
          action: inEditor(() => {
            setPanelsHidden(false);
            if (panelsCollapsed.layers && layerTab === "layers") {
              togglePanel("layers");
            } else if (!panelsCollapsed.layers && layerTab === "layers" && screen === "editor") {
              togglePanel("layers");
            } else {
              if (panelsCollapsed.layers) togglePanel("layers");
              setLayerTab("layers");
            }
          }),
        },
        {
          label: "Paths",
          checked: screen === "editor" && !panelsHidden && !panelsCollapsed.layers && layerTab === "paths",
          action: inEditor(() => {
            setPanelsHidden(false);
            if (panelsCollapsed.layers) togglePanel("layers");
            setLayerTab("paths");
          }),
        },
        {
          label: "Swatches",
          checked: screen === "editor" && !panelsHidden && !panelsCollapsed.history && topTab === "swatches",
          action: inEditor(() => {
            setPanelsHidden(false);
            if (panelsCollapsed.history) togglePanel("history");
            setTopTab("swatches");
          }),
        },
      ],
    },
    {
      key: "More",
      items: [
        {
          label: "Keyboard Shortcuts…",
          action: () => setActiveDialog({ kind: "shortcuts" }),
        },
        { type: "separator" },
        {
          label: "wpseemol Home",
          action: () => window.open(site, "_blank", "noopener,noreferrer"),
        },
        {
          label: "All Tools",
          action: () => window.open(`${site}/tools`, "_blank", "noopener,noreferrer"),
        },
        {
          label: "Projects",
          action: () => window.open(`${site}/projects`, "_blank", "noopener,noreferrer"),
        },
        {
          label: "Report a Bug",
          action: () => window.open(`${site}/contact`, "_blank", "noopener,noreferrer"),
        },
      ],
    },
  ];
}

function flattenSearchEntries(
  menus: EditorMenu[],
): { id: string; group: string; label: string; shortcut?: string; run: () => void }[] {
  const out: { id: string; group: string; label: string; shortcut?: string; run: () => void }[] = [];
  const walk = (group: string, entries: MenuEntry[]) => {
    for (const entry of entries) {
      if (entry.type === "separator") continue;
      if (entry.children?.length) {
        walk(`${group} › ${entry.label}`, entry.children);
      } else if (entry.action && !entry.disabled) {
        out.push({
          id: `${group}:${entry.label}`,
          group,
          label: entry.label,
          shortcut: entry.shortcut,
          run: entry.action,
        });
      }
    }
  };
  for (const m of menus) walk(m.key, m.items);
  return out;
}

export function TopMenuBar() {
  const [open, setOpen] = useState<MenuKey>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [accountOpen, setAccountOpen] = useState(false);
  const barRef = useRef<HTMLDivElement>(null);
  const { user, label, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const menus = useEditorMenus();

  const screen = useEditorStore((s) => s.screen);
  const setScreen = useEditorStore((s) => s.setScreen);
  const ensureEditorOpen = useEditorStore((s) => s.ensureEditorOpen);
  const setTool = useEditorStore((s) => s.setTool);
  const setCloudDialog = useEditorStore((s) => s.setCloudDialog);
  const activeDocument = useEditorStore((s) => s.activeDocument);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (!barRef.current?.contains(e.target as Node)) {
        setOpen(null);
        setAccountOpen(false);
        setSearchOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(null);
        setAccountOpen(false);
        setSearchOpen(false);
      }
    };
    document.addEventListener("mousedown", onDoc);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  const searchHits = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const cmds = flattenSearchEntries(menus).filter(
      (c) => c.label.toLowerCase().includes(q) || c.group.toLowerCase().includes(q),
    );
    const tools = TOOLS.filter((t) => t.label.toLowerCase().includes(q)).map((t) => ({
      id: `tool:${t.id}`,
      group: "Tool",
      label: t.label,
      shortcut: undefined as string | undefined,
      run: () => {
        ensureEditorOpen();
        setTool(t.id);
      },
    }));
    return [...tools, ...cmds].slice(0, 10);
  }, [query, menus, ensureEditorOpen, setTool]);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) void document.documentElement.requestFullscreen();
    else void document.exitFullscreen();
  };

  const site = (
    process.env.NEXT_PUBLIC_WPSEEMOL_URL || "https://www.wpseemol.site"
  ).replace(/\/+$/, "");
  const links = [
    { label: "About", href: `${site}/about` },
    { label: "Report a bug", href: `${site}/contact` },
    { label: "Tools", href: `${site}/tools` },
    { label: "Projects", href: `${site}/projects` },
  ];

  return (
    <div
      ref={barRef}
      className="relative z-40 flex h-8.25 shrink-0 select-none items-center border-b border-line bg-pp-app px-1 text-[13px] text-pp-text"
    >
      <button
        type="button"
        onClick={() => setScreen("hub")}
        className="mr-1 grid h-6.5 w-7 place-items-center hover:bg-pp-raise"
        title="wpSketch home"
        aria-label="wpSketch home"
      >
        <Logo className="size-4.5" />
      </button>

      {menus.map((menu) => {
        const isOpen = open === menu.key;
        return (
          <div key={menu.key} className="relative">
            <button
              type="button"
              aria-haspopup="menu"
              aria-expanded={isOpen}
              className={`h-6.25 px-2 transition-colors ${
                isOpen
                  ? "bg-brand-600 text-white"
                  : "hover:bg-pp-raise"
              }`}
              onClick={() => {
                setAccountOpen(false);
                setOpen(isOpen ? null : menu.key);
              }}
              onMouseEnter={() => {
                if (open && open !== menu.key) setOpen(menu.key);
              }}
            >
              {menu.key}
            </button>

            {isOpen && (
              <DropdownPanel
                entries={menu.items}
                onDone={() => setOpen(null)}
                alignRight={menu.key === "More"}
              />
            )}
          </div>
        );
      })}

      <span className="ml-2">
        {user ? (
          <span className="relative">
            <FlairButton
              onClick={() => {
                setOpen(null);
                setAccountOpen((o) => !o);
              }}
              variant="primary"
              className="h-6.25! rounded-xs! px-2.5! py-0! text-[13px]!"
              title={label ?? undefined}
            >
              Account
            </FlairButton>
            {accountOpen && (
              <div className="absolute top-full left-0 z-50 mt-1 min-w-56 border border-line bg-elev py-1 text-body shadow-2xl">
                <p className="truncate border-b border-line px-3.5 py-1.5 text-xs text-muted">
                  {label}
                </p>
                {[
                  { label: "Open from Cloud…", action: () => setCloudDialog("open") },
                  ...(screen === "editor"
                    ? [{ label: "Save to Cloud…", action: () => setCloudDialog("save") }]
                    : []),
                  { label: "Sign out", action: () => void logout() },
                ].map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    className="flex h-7 w-full items-center px-3.5 text-left text-[13px] text-body hover:bg-brand-600 hover:text-white"
                    onClick={() => {
                      item.action();
                      setAccountOpen(false);
                    }}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            )}
          </span>
        ) : (
          <FlairButton
            onClick={() => void signInKeepingWork(activeDocument())}
            variant="primary"
            className="h-6.25! rounded-xs! px-2.5! py-0! text-[13px]!"
          >
            Account
          </FlairButton>
        )}
      </span>

      <div className="relative ml-1.5">
        {searchOpen ? (
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search menus & tools…"
            className="pp-field w-46"
          />
        ) : (
          <button
            type="button"
            className="grid h-6.5 w-6.5 place-items-center hover:bg-pp-raise"
            onClick={() => {
              setOpen(null);
              setQuery("");
              setSearchOpen(true);
            }}
            aria-label="Search commands"
            title="Search commands"
          >
            <Icon name="search" size={17} strokeWidth={1.8} />
          </button>
        )}
        {searchOpen && query.trim() && (
          <div className="absolute top-full left-0 z-50 mt-1 min-w-68 border border-line bg-elev py-1 text-body shadow-2xl">
            {searchHits.length === 0 ? (
              <p className="px-3.5 py-2 text-xs text-muted">No matching commands</p>
            ) : (
              searchHits.map((hit) => (
                <button
                  key={hit.id}
                  type="button"
                  onClick={() => {
                    hit.run();
                    setSearchOpen(false);
                    setQuery("");
                  }}
                  className="flex h-7.5 w-full items-center justify-between gap-3 px-3 text-left text-[13px] text-body hover:bg-brand-600 hover:text-white"
                >
                  <span className="truncate">
                    <span className="opacity-65">{hit.group} › </span>
                    {hit.label}
                  </span>
                  {hit.shortcut && (
                    <span className="shrink-0 text-xs opacity-70">{hit.shortcut}</span>
                  )}
                </button>
              ))
            )}
          </div>
        )}
      </div>

      <button
        type="button"
        className="grid h-6.5 w-6.5 place-items-center hover:bg-pp-raise"
        onClick={toggleFullscreen}
        aria-label="Fullscreen"
        title="Fullscreen"
      >
        <Icon name="fullscreen" size={17} strokeWidth={1.8} />
      </button>

      <div className="ml-auto hidden items-center md:flex">
        {links.map((l) => (
          <a
            key={l.label}
            href={l.href}
            target="_blank"
            rel="noreferrer"
            className="flex h-5.75 items-center px-1.5 hover:bg-pp-raise"
          >
            {l.label}
          </a>
        ))}
        <button
          type="button"
          onClick={toggleTheme}
          className="ml-1 grid h-6.5 w-6.5 place-items-center hover:bg-pp-raise"
          aria-label={theme === "dark" ? "Light theme" : "Dark theme"}
          title={theme === "dark" ? "Light theme" : "Dark theme"}
        >
          <Icon name={theme === "dark" ? "sun" : "moon"} size={16} />
        </button>
      </div>
    </div>
  );
}

function DropdownPanel({
  entries,
  onDone,
  nested = false,
  alignRight = false,
}: {
  entries: MenuEntry[];
  onDone: () => void;
  nested?: boolean;
  alignRight?: boolean;
}) {
  const [subIdx, setSubIdx] = useState<number | null>(null);

  return (
    <div
      role="menu"
      className={`absolute z-50 min-w-58 border border-line bg-elev py-1 text-[13px] text-body shadow-2xl ${
        nested
          ? alignRight
            ? "right-full -top-1 -mr-px"
            : "left-full -top-1 -ml-px"
          : alignRight
            ? "top-full right-0 mt-0.5"
            : "top-full left-0 mt-0.5"
      }`}
    >
      {entries.map((entry, idx) => {
        if (entry.type === "separator") {
          return (
            <div
              key={`sep-${idx}`}
              role="separator"
              className="my-1 h-px bg-line"
            />
          );
        }

        const hasSub = !!entry.children?.length;
        const subOpen = subIdx === idx && hasSub;

        return (
          <div
            key={entry.label}
            className="relative"
            onMouseEnter={() => setSubIdx(hasSub ? idx : null)}
          >
            <button
              type="button"
              role="menuitem"
              disabled={entry.disabled}
              onClick={() => {
                if (entry.disabled) return;
                if (hasSub) {
                  setSubIdx(subOpen ? null : idx);
                  return;
                }
                entry.action?.();
                if (!entry.keepOpen) onDone();
              }}
              className={`group flex h-7.25 w-full items-center pr-3 pl-2 text-left transition-colors disabled:pointer-events-none disabled:opacity-40 ${
                subOpen
                  ? "bg-brand-600/15 text-body"
                  : entry.danger
                    ? "text-danger hover:bg-danger hover:text-white"
                    : "text-body hover:bg-brand-600 hover:text-white"
              }`}
            >
              <span
                aria-hidden
                className="grid w-5 shrink-0 place-items-center text-[12px] leading-none font-bold"
              >
                {entry.checked ? "✓" : ""}
              </span>
              <span className="flex-1 whitespace-nowrap pr-5">{entry.label}</span>
              {hasSub ? (
                <span
                  aria-hidden
                  className="ml-auto pl-2 text-sm leading-none opacity-75 group-hover:opacity-100"
                >
                  ›
                </span>
              ) : entry.shortcut ? (
                <span className="ml-auto pl-4 text-xs whitespace-nowrap text-muted group-hover:text-white/85">
                  {entry.shortcut}
                </span>
              ) : null}
            </button>

            {subOpen && entry.children && (
              <DropdownPanel
                entries={entry.children}
                onDone={onDone}
                nested
                alignRight={alignRight}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}
