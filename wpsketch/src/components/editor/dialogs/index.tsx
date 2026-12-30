"use client";

import { useEditorStore } from "@/store/useEditorStore";
import { AboutDialog } from "./AboutDialog";
import { AddGuidesDialog } from "./AddGuidesDialog";
import { CanvasSizeDialog } from "./CanvasSizeDialog";
import { FileInfoDialog } from "./FileInfoDialog";
import { FillDialog } from "./FillDialog";
import { RefineEdgeDialog } from "./RefineEdgeDialog";
import { ImageSizeDialog } from "./ImageSizeDialog";
import { PreferencesDialog } from "./PreferencesDialog";
import { RenameLayerDialog } from "./RenameLayerDialog";
import { ShortcutsDialog } from "./ShortcutsDialog";
import { StrokeDialog } from "./StrokeDialog";
import { TextLayerDialog } from "./TextLayerDialog";

/** Renders whichever menu popup is open (`activeDialog` in the editor store). */
export function EditorDialogs() {
  const dialog = useEditorStore((s) => s.activeDialog);
  const setActiveDialog = useEditorStore((s) => s.setActiveDialog);
  const doc = useEditorStore((s) => s.documents.find((d) => d.id === s.activeDocumentId) ?? null);
  const close = () => setActiveDialog(null);

  if (!dialog) return null;

  switch (dialog.kind) {
    case "shortcuts":
      return <ShortcutsDialog onClose={close} />;
    case "preferences":
      return <PreferencesDialog onClose={close} />;
    case "about":
      return <AboutDialog onClose={close} />;
    case "refineEdge":
      return <RefineEdgeDialog onClose={close} />;
  }

  if (!doc) return null;

  switch (dialog.kind) {
    case "addGuides":
      return <AddGuidesDialog doc={doc} onClose={close} />;
    case "canvasSize":
      return <CanvasSizeDialog doc={doc} onClose={close} />;
    case "imageSize":
      return <ImageSizeDialog doc={doc} onClose={close} />;
    case "fileInfo":
      return <FileInfoDialog doc={doc} onClose={close} />;
    case "renameLayer":
      return <RenameLayerDialog doc={doc} onClose={close} />;
    case "fill":
      return <FillDialog onClose={close} />;
    case "stroke":
      return <StrokeDialog onClose={close} />;
    case "textPrompt":
      return <TextLayerDialog doc={doc} {...dialog} onClose={close} />;
  }
}
