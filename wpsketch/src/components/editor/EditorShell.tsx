"use client";

import { useEffect } from "react";
import { useAuth } from "@/components/AuthProvider";
import { takePendingDoc } from "@/lib/pending-doc";
import { useEditorStore } from "@/store/useEditorStore";
import { AdSidebar } from "./AdSidebar";
import { CanvasViewport } from "./CanvasViewport";
import { CloudProjectsDialog } from "./CloudProjectsDialog";
import { DocumentTabs } from "./DocumentTabs";
import { ExportModal } from "./ExportModal";
import { LeftToolbar } from "./LeftToolbar";
import { MobileToolDock, MobileTopBar } from "./MobileChrome";
import { NewProjectModal } from "./NewProjectModal";
import { OptionsBar } from "./OptionsBar";
import { RightPanels } from "./RightPanels";
import { StartHub } from "./StartHub";
import { TopMenuBar } from "./TopMenuBar";
import type { ToolId } from "@/types/editor";

const KEY_TOOLS: Record<string, ToolId> = {
  v: "move",
  m: "marquee",
  l: "lasso",
  w: "wand",
  c: "crop",
  i: "eyedropper",
  j: "heal",
  s: "clone",
  b: "brush",
  e: "eraser",
  g: "gradient",
  r: "blur",
  t: "text",
  p: "pen",
  u: "shape",
  h: "hand",
  z: "zoom",
};

export function EditorShell() {
  const screen = useEditorStore((s) => s.screen);
  const { user, loading } = useAuth();

  // After the Google sign-in redirect: bring back the canvas that was open, then offer to save it.
  useEffect(() => {
    if (loading) return;
    let cancelled = false;
    void (async () => {
      const text = await takePendingDoc();
      if (!text || cancelled) return;
      const store = useEditorStore.getState();
      await store.openProjectText(text);
      if (user) store.setCloudDialog("save");
    })();
    return () => {
      cancelled = true;
    };
  }, [loading, user]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

      const store = useEditorStore.getState();
      const meta = e.metaKey || e.ctrlKey;

      if (e.code === "Space" && !e.repeat) {
        e.preventDefault();
        store.setSpacePan(true);
      }

      if (meta && e.key.toLowerCase() === "z" && !e.shiftKey) {
        e.preventDefault();
        void store.undo();
        return;
      }
      if (meta && (e.key.toLowerCase() === "y" || (e.key.toLowerCase() === "z" && e.shiftKey))) {
        e.preventDefault();
        void store.redo();
        return;
      }
      if (meta && e.key.toLowerCase() === "d") {
        e.preventDefault();
        store.clearSelection();
        return;
      }
      if (meta && e.key.toLowerCase() === "c") {
        e.preventDefault();
        store.copyLayer();
        return;
      }
      if (meta && e.key.toLowerCase() === "v") {
        e.preventDefault();
        store.pasteLayer();
        return;
      }
      if (meta && e.key.toLowerCase() === "s") {
        e.preventDefault();
        if (e.shiftKey) store.setExportOpen(true);
        else if (store.activeDocument()) store.setCloudDialog("save");
        return;
      }
      if (meta && e.key === "0") {
        e.preventDefault();
        store.setViewport({ zoom: 1, panX: 0, panY: 0 });
        return;
      }
      if (e.key === "Delete" || e.key === "Backspace") {
        if (store.activeDocument()?.selection.kind !== "none") {
          e.preventDefault();
          store.deleteSelectionPixels();
        }
        return;
      }
      if (e.key === "Enter" && store.cropBox) {
        e.preventDefault();
        applyCrop();
        return;
      }
      if (e.key.toLowerCase() === "x" && !meta) {
        store.swapColors();
        return;
      }
      if (e.key.toLowerCase() === "d" && !meta) {
        store.resetColors();
        return;
      }

      if (!meta && !e.altKey) {
        const tool = KEY_TOOLS[e.key.toLowerCase()];
        if (tool) {
          e.preventDefault();
          store.setTool(tool);
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === "Space") {
        useEditorStore.getState().setSpacePan(false);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, []);

  return (
    <div className="flex h-dvh overflow-hidden bg-pp-app text-body">
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="hidden md:block">
          <TopMenuBar />
        </div>
        <div className="md:hidden">
          <MobileTopBar />
        </div>
        {screen === "hub" ? (
          <StartHub />
        ) : (
          <>
            <div className="hidden md:block">
              <OptionsBar />
            </div>
            <div className="flex min-h-0 flex-1">
              <div className="hidden md:flex">
                <LeftToolbar />
              </div>
              <div className="flex min-w-0 flex-1 flex-col">
                <DocumentTabs />
                <CanvasViewport />
              </div>
              <div className="hidden md:flex">
                <RightPanels />
              </div>
            </div>
            <div className="md:hidden">
              <MobileToolDock />
            </div>
          </>
        )}
      </div>
      <AdSidebar />
      <NewProjectModal />
      <ExportModal />
      <CloudProjectsDialog />
    </div>
  );
}

function applyCrop() {
  const store = useEditorStore.getState();
  const doc = store.activeDocument();
  const box = store.cropBox;
  if (!doc || !box || box.w < 2 || box.h < 2) return;

  // Shift all layers relative to crop origin and resize document
  store.updateActiveDocument((d) => ({
    ...d,
    width: Math.round(box.w),
    height: Math.round(box.h),
    layers: d.layers.map((l) => ({
      ...l,
      x: l.x - box.x,
      y: l.y - box.y,
    })),
    dirty: true,
  }));
  store.setCropBox(null);
  void store.pushHistory("Crop");
}
