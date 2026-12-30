"use client";

import { useEffect } from "react";
import { useAuth } from "@/components/AuthProvider";
import { useEditorShortcuts } from "@/hooks/useEditorShortcuts";
import { useLocalSession } from "@/hooks/useLocalSession";
import { readToolPrefs } from "@/lib/tool-prefs";
import { setSelectionMaskNotify } from "@/engine/selectionMask";
import { useEditorStore } from "@/store/useEditorStore";
import { AdSidebar } from "./AdSidebar";
import { CanvasViewport } from "./CanvasViewport";
import { CloudProjectsDialog } from "./CloudProjectsDialog";
import { EditorDialogs } from "./dialogs";
import { DocumentTabs } from "./DocumentTabs";
import { ExportModal } from "./ExportModal";
import { GlobalFileInputs } from "./GlobalFileInputs";
import { LeftToolbar } from "./LeftToolbar";
import { MobileToolDock, MobileTopBar } from "./MobileChrome";
import { NewProjectModal } from "./NewProjectModal";
import { OptionsBar } from "./OptionsBar";
import { RightPanels } from "./RightPanels";
import { StartHub } from "./StartHub";
import { TopMenuBar } from "./TopMenuBar";

export function EditorShell() {
  const screen = useEditorStore((s) => s.screen);
  const sessionReady = useEditorStore((s) => s.sessionReady);
  const menuOnly = useEditorStore((s) => s.view.screenMode === "menubar");
  const { user } = useAuth();
  useEditorShortcuts();
  useLocalSession(!!user);

  useEffect(() => {
    const prefs = readToolPrefs();
    const store = useEditorStore.getState();
    store.setMarqueeMode(prefs.marqueeMode);
    store.setLassoMode(prefs.lassoMode);
    store.setToolOptions({
      shapeType: prefs.shapeType,
      selectionMode: prefs.selectionMode,
      feather: prefs.feather,
      antiAlias: prefs.antiAlias,
      marqueeStyle: prefs.marqueeStyle,
      marqueeWidth: prefs.marqueeWidth,
      marqueeHeight: prefs.marqueeHeight,
    });
    setSelectionMaskNotify(() => useEditorStore.getState().bump());
    return () => setSelectionMaskNotify(null);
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
        {!sessionReady ? (
          <div className="flex flex-1 items-center justify-center text-pp-dim">Opening…</div>
        ) : screen === "hub" ? (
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
      <GlobalFileInputs />
    </div>
  );
}
