"use client";

import { useEffect } from "react";
import { useAuth } from "@/components/AuthProvider";
import { takePendingDoc } from "@/lib/pending-doc";
import { useEditorStore } from "@/store/useEditorStore";
import { AdSidebar } from "./AdSidebar";
import { CanvasViewport } from "./CanvasViewport";
import { CloudProjectsDialog } from "./CloudProjectsDialog";
import { DocumentTabs } from "./DocumentTabs";
import { EditorDialogs } from "./EditorDialogs";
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
  const screenMode = useEditorStore((s) => s.view.screenMode);
  const openImageFile = useEditorStore((s) => s.openImageFile);
  const placeImageFile = useEditorStore((s) => s.placeImageFile);
  const openProjectJson = useEditorStore((s) => s.openProjectJson);
  const ensureEditorOpen = useEditorStore((s) => s.ensureEditorOpen);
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
      if (useEditorStore.getState().activeDialog) return;

      const store = useEditorStore.getState();
      const meta = e.metaKey || e.ctrlKey;
      const lower = e.key.toLowerCase();

      if (e.code === "Space" && !e.repeat) {
        e.preventDefault();
        store.setSpacePan(true);
      }

      if (meta && e.altKey && lower === "n") {
        e.preventDefault();
        store.setNewProjectOpen(true);
        return;
      }
      if (meta && e.altKey && lower === "c") {
        e.preventDefault();
        store.ensureEditorOpen();
        store.setActiveDialog({ kind: "canvasSize" });
        return;
      }
      if (meta && e.altKey && lower === "i") {
        e.preventDefault();
        store.ensureEditorOpen();
        store.setActiveDialog({ kind: "imageSize" });
        return;
      }
      if (meta && e.altKey && lower === "f") {
        e.preventDefault();
        store.ensureEditorOpen();
        void store.repeatLastFilter();
        return;
      }

      if (meta && lower === "o") {
        e.preventDefault();
        document.getElementById("ps-global-open-input")?.click();
        return;
      }
      if (meta && lower === "z" && !e.shiftKey) {
        e.preventDefault();
        void store.undo();
        return;
      }
      if (meta && (lower === "y" || (lower === "z" && e.shiftKey))) {
        e.preventDefault();
        void store.redo();
        return;
      }
      if (meta && lower === "a") {
        e.preventDefault();
        store.ensureEditorOpen();
        store.selectAll();
        return;
      }
      if (meta && lower === "d") {
        e.preventDefault();
        if (e.shiftKey) store.reselect();
        else store.clearSelection();
        return;
      }
      if (meta && lower === "c") {
        e.preventDefault();
        store.copyLayer();
        return;
      }
      if (meta && lower === "v") {
        e.preventDefault();
        store.pasteLayer();
        return;
      }
      if (meta && lower === "j") {
        e.preventDefault();
        store.ensureEditorOpen();
        store.duplicateLayer();
        return;
      }
      if (meta && lower === "e") {
        e.preventDefault();
        store.mergeDown();
        return;
      }
      if (meta && lower === "i") {
        e.preventDefault();
        store.ensureEditorOpen();
        void store.applyFilter("invert");
        return;
      }
      if (meta && lower === "s") {
        e.preventDefault();
        if (e.shiftKey) store.setExportOpen(true);
        else if (store.activeDocument()) store.setCloudDialog("save");
        return;
      }
      if (meta && lower === "h") {
        e.preventDefault();
        store.ensureEditorOpen();
        store.toggleExtras();
        return;
      }
      if (meta && lower === "r") {
        e.preventDefault();
        store.ensureEditorOpen();
        store.toggleRulers();
        return;
      }
      if (meta && e.key === "'") {
        e.preventDefault();
        store.ensureEditorOpen();
        store.toggleShow("grid");
        return;
      }
      if (meta && e.key === ";") {
        e.preventDefault();
        store.ensureEditorOpen();
        store.toggleSnap();
        return;
      }
      if (meta && (e.key === "=" || e.key === "+")) {
        e.preventDefault();
        store.ensureEditorOpen();
        store.zoomIn();
        return;
      }
      if (meta && e.key === "-") {
        e.preventDefault();
        store.ensureEditorOpen();
        store.zoomOut();
        return;
      }
      if (meta && e.key === "0") {
        e.preventDefault();
        store.ensureEditorOpen();
        store.fitTheArea();
        return;
      }
      if (meta && e.key === "1") {
        e.preventDefault();
        store.ensureEditorOpen();
        store.pixelToPixel();
        return;
      }
      if (e.key === "F7") {
        e.preventDefault();
        store.ensureEditorOpen();
        store.setPanelsHidden(false);
        store.togglePanel("layers");
        return;
      }
      if (e.key === "Tab" && store.screen === "editor") {
        e.preventDefault();
        store.setPanelsHidden(!store.panelsHidden);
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
        store.cropToSelection();
        return;
      }
      if (lower === "x" && !meta) {
        store.swapColors();
        return;
      }
      if (lower === "d" && !meta) {
        store.resetColors();
        return;
      }

      if (!meta && !e.altKey) {
        const tool = KEY_TOOLS[lower];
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

  const handleGlobalOpen = async (files: FileList | null) => {
    if (!files?.length) return;
    for (const file of Array.from(files)) {
      const name = file.name.toLowerCase();
      if (name.endsWith(".json") || name.endsWith(".wppsd")) {
        await openProjectJson(file);
      } else if (
        file.type.startsWith("image/") ||
        /\.(png|jpe?g|webp|svg|gif|bmp)$/i.test(name)
      ) {
        await openImageFile(file);
      }
    }
  };

  const handleGlobalPlace = async (files: FileList | null) => {
    if (!files?.length) return;
    ensureEditorOpen();
    for (const file of Array.from(files)) {
      if (
        file.type.startsWith("image/") ||
        /\.(png|jpe?g|webp|svg|gif|bmp)$/i.test(file.name)
      ) {
        await placeImageFile(file);
      }
    }
  };

  const menuOnly = screenMode === "menubar";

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
            {!menuOnly && (
              <div className="hidden md:block">
                <OptionsBar />
              </div>
            )}
            <div className="flex min-h-0 flex-1">
              {!menuOnly && (
                <div className="hidden md:flex">
                  <LeftToolbar />
                </div>
              )}
              <div className="flex min-w-0 flex-1 flex-col">
                <DocumentTabs />
                <CanvasViewport />
              </div>
              {!menuOnly && (
                <div className="hidden md:flex">
                  <RightPanels />
                </div>
              )}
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
      <EditorDialogs />

      <input
        id="ps-global-open-input"
        type="file"
        accept="image/*,.json,.wppsd,.svg"
        multiple
        className="hidden"
        onChange={(e) => {
          void handleGlobalOpen(e.target.files);
          e.target.value = "";
        }}
      />
      <input
        id="ps-global-place-input"
        type="file"
        accept="image/*,.svg"
        multiple
        className="hidden"
        onChange={(e) => {
          void handleGlobalPlace(e.target.files);
          e.target.value = "";
        }}
      />
    </div>
  );
}
