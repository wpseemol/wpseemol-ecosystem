import * as ops from "@/lib/editor-ops";
import { ed, run, type MenuCtx } from "../context";
import { SEP, type MenuEntry } from "../types";

const openInput = (id: string) => () => document.getElementById(id)?.click();

export function fileMenu(c: MenuCtx): MenuEntry[] {
  const noDoc = !c.doc;
  return [
    { label: "New...", shortcut: "Alt+Ctrl + N", action: () => ed().setNewProjectOpen(true) },
    { label: "Open...", shortcut: "Ctrl + O", action: openInput("ps-global-open-input") },
    { label: "Open & Place...", action: openInput("ps-global-place-input") },
    {
      label: "Open More",
      children: [
        { label: "Open from Cloud...", action: () => ed().setCloudDialog("open") },
        { label: "Templates...", action: () => ed().setNewProjectOpen(true) },
        { label: "Home Hub", action: () => ed().setScreen("hub") },
      ],
    },
    SEP,
    {
      label: "Share",
      children: [
        { label: c.doc && ops.canShare() ? "Share Image..." : "Download Image", disabled: noDoc, action: () => void ops.shareImage() },
        { label: "Copy Image", disabled: noDoc, action: () => void ops.copyImageToClipboard() },
      ],
    },
    SEP,
    { label: "Save", shortcut: "Ctrl + S", disabled: noDoc, action: run(() => ed().setCloudDialog("save")) },
    { label: "Save as WPPSD", disabled: noDoc, action: () => void ops.saveAs("wppsd") },
    SEP,
    {
      label: "Save More",
      children: [
        { label: "Save to Cloud...", disabled: noDoc, action: () => ed().setCloudDialog("save") },
        { label: "JSON Project", disabled: noDoc, action: () => void ops.saveAs("json") },
        { label: "WPPSD", disabled: noDoc, action: () => void ops.saveAs("wppsd") },
      ],
    },
    {
      label: "Export as",
      children: [
        { label: "PNG", disabled: noDoc, action: () => ed().openExportAs("png") },
        { label: "JPG", disabled: noDoc, action: () => ed().openExportAs("jpg") },
        { label: "WEBP", disabled: noDoc, action: () => ed().openExportAs("webp") },
        { label: "PDF", disabled: noDoc, action: () => ed().openExportAs("pdf") },
        SEP,
        { label: "More...", shortcut: "Alt+Shift+Ctrl + S", disabled: noDoc, action: () => ed().openExportAs("png") },
      ],
    },
    { label: "Print...", shortcut: "Ctrl + P", disabled: noDoc, action: ops.printDocument },
    SEP,
    { label: "Export Layers...", disabled: noDoc, action: ops.exportLayers },
    { label: "Export Color Lookup...", disabled: true },
    SEP,
    { label: "File Info...", disabled: noDoc, action: run(() => ed().setActiveDialog({ kind: "fileInfo" })) },
    SEP,
    { label: "Automate", disabled: true, children: [] },
    { label: "Script...", disabled: true },
    SEP,
    { label: "Close", shortcut: "Ctrl + W", disabled: noDoc, action: () => c.doc && ed().closeDocument(c.doc.id) },
    { label: "Close All", disabled: noDoc, action: () => ed().closeAllDocuments() },
  ];
}
