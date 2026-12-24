"use client";

import { useShallow } from "zustand/react/shallow";
import { useTheme } from "@/components/ThemeProvider";
import { useCanInstall } from "@/lib/pwa-install";
import { useEditorStore } from "@/store/useEditorStore";

/** Imperative store access for menu actions (always reads the latest state). */
export const ed = () => useEditorStore.getState();

/** Wraps an action so it first opens the editor (works from the start hub too). */
export const run = (fn: () => void) => () => {
  ed().ensureEditorOpen();
  fn();
};

/** Reactive state the menus need for checkmarks and disabled states. */
export function useMenuContext() {
  const { theme, setTheme } = useTheme();
  const canInstall = useCanInstall();
  const state = useEditorStore(
    useShallow((s) => {
      const doc = s.documents.find((d) => d.id === s.activeDocumentId) ?? null;
      const layerIdx = doc ? doc.layers.findIndex((l) => l.id === doc.activeLayerId) : -1;
      return {
        screen: s.screen,
        doc,
        documents: s.documents,
        layer: doc && layerIdx >= 0 ? doc.layers[layerIdx] : null,
        layerIdx,
        layerCount: doc?.layers.length ?? 0,
        hasSelection: !!doc && doc.selection.kind !== "none",
        canUndo: s.historyIndex > 0,
        canRedo: s.historyIndex < s.history.length - 1,
        hasClipboard: !!s.clipboard,
        lastSelection: !!s.lastSelection,
        lastFilter: s.lastFilter,
        view: s.view,
        showTransform: s.toolOptions.showTransform,
        activeFlyout: s.activeFlyout,
        topTab: s.topTab,
        layerTab: s.layerTab,
        panelsHidden: s.panelsHidden,
        collapsed: s.panelsCollapsed,
        adCollapsed: s.adCollapsed,
      };
    }),
  );
  return {
    ...state,
    otherDocs: state.documents.filter((d) => d.id !== state.doc?.id),
    theme,
    setTheme,
    canInstall,
  };
}

export type MenuCtx = ReturnType<typeof useMenuContext>;
