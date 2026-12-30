"use client";

import { useEffect } from "react";
import * as ops from "@/lib/editor-ops";
import { applyToolPick, currentPick } from "@/components/editor/ToolFlyout";
import { groupForTool } from "@/lib/tool-groups";
import { useEditorStore } from "@/store/useEditorStore";
import type { ToolId } from "@/types/editor";

const ed = () => useEditorStore.getState();
const open = (fn: () => void) => () => {
  ed().ensureEditorOpen();
  fn();
};

const TOOL_KEYS: Record<string, ToolId> = {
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

/** Combo → action. Combos are `ctrl+alt+shift+<key>` in that order ("ctrl" also means ⌘). */
const COMBOS: Record<string, () => void> = {
  "ctrl+z": () => void ed().undo(),
  "ctrl+shift+z": () => void ed().redo(),
  "ctrl+y": () => void ed().redo(),
  "ctrl+alt+n": () => ed().setNewProjectOpen(true),
  "ctrl+o": () => document.getElementById("ps-global-open-input")?.click(),
  "ctrl+s": () => ed().activeDocument() && ed().setCloudDialog("save"),
  "ctrl+shift+s": () => ed().activeDocument() && ed().openExportAs("png"),
  "ctrl+alt+shift+s": () => ed().activeDocument() && ed().openExportAs("png"),
  "ctrl+p": ops.printDocument,
  "ctrl+w": () => {
    const doc = ed().activeDocument();
    if (doc) ed().closeDocument(doc.id);
  },
  "ctrl+x": ops.cut,
  "ctrl+c": () => ed().copyLayer(),
  "ctrl+v": () => ed().pasteLayer(),
  "shift+f5": () => ed().activeDocument() && ed().setActiveDialog({ kind: "fill" }),
  "ctrl+t": open(() => (ed().setTool("move"), ed().setToolOptions({ showTransform: true }))),
  "ctrl+alt+t": open(() => (ed().setTool("move"), ed().setToolOptions({ showTransform: true }))),
  "ctrl+k": () => ed().setActiveDialog({ kind: "preferences" }),
  "ctrl+alt+c": open(() => ed().setActiveDialog({ kind: "canvasSize" })),
  "ctrl+alt+i": open(() => ed().setActiveDialog({ kind: "imageSize" })),
  "ctrl+i": open(() => void ed().applyFilter("invert")),
  "ctrl+shift+u": open(() => void ed().applyFilter("grayscale")),
  "ctrl+shift+l": open(() => void ed().applyFilter("autoTone")),
  "ctrl+alt+shift+l": open(() => void ed().applyFilter("autoContrast")),
  "ctrl+shift+b": open(() => void ed().applyFilter("autoColor")),
  "ctrl+alt+f": open(() => void ed().repeatLastFilter()),
  "ctrl+.": open(() => ed().trimTransparentPixels()),
  "ctrl+shift+n": open(() => ed().addRasterLayer()),
  "ctrl+j": open(() => ed().duplicateLayer()),
  "ctrl+g": open(ops.groupActiveLayer),
  "ctrl+e": () => ed().mergeDown(),
  "ctrl+]": () => ed().arrangeLayer("forward"),
  "ctrl+[": () => ed().arrangeLayer("backward"),
  "ctrl+shift+]": () => ed().arrangeLayer("front"),
  "ctrl+shift+[": () => ed().arrangeLayer("back"),
  "ctrl+a": open(() => ed().selectAll()),
  "ctrl+d": () => ed().clearSelection(),
  "ctrl+shift+d": () => ed().reselect(),
  "ctrl+=": open(() => ed().zoomIn()),
  "ctrl+shift+=": open(() => ed().zoomIn()),
  "ctrl+-": open(() => ed().zoomOut()),
  "ctrl+0": open(() => ed().fitTheArea()),
  "ctrl+1": open(() => ed().pixelToPixel()),
  "ctrl+h": open(() => ed().toggleExtras()),
  "ctrl+r": open(() => ed().toggleRulers()),
  "ctrl+'": open(() => ed().toggleShow("grid")),
  "ctrl+;": open(() => ed().toggleSnap()),
  f7: open(() => (ed().setPanelsHidden(false), ed().togglePanel("layers"))),
};

const CODE_KEYS: Record<string, string> = {
  BracketLeft: "[",
  BracketRight: "]",
  Equal: "=",
  NumpadAdd: "=",
  Minus: "-",
  NumpadSubtract: "-",
  Period: ".",
  Quote: "'",
  Semicolon: ";",
};

const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

function keyOf(e: KeyboardEvent) {
  if (e.code.startsWith("Key")) return e.code.slice(3).toLowerCase();
  if (e.code.startsWith("Digit")) return e.code.slice(5);
  return CODE_KEYS[e.code] ?? e.key.toLowerCase();
}

function comboOf(e: KeyboardEvent) {
  return [e.ctrlKey || e.metaKey ? "ctrl" : "", e.altKey ? "alt" : "", e.shiftKey ? "shift" : "", keyOf(e)]
    .filter(Boolean)
    .join("+");
}

function isTyping(e: KeyboardEvent) {
  const tag = (e.target as HTMLElement | null)?.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || !!document.querySelector("[role='dialog']");
}

/** Photopea-style keyboard shortcuts for the whole app. */
export function useEditorShortcuts() {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isTyping(e)) return;
      const s = ed();

      const action = COMBOS[comboOf(e)];
      if (action) {
        e.preventDefault();
        action();
        return;
      }

      if (e.code === "Space" && !e.repeat) {
        e.preventDefault();
        s.setSpacePan(true);
        return;
      }
      if (e.key === "Tab" && s.screen === "editor") {
        e.preventDefault();
        s.setPanelsHidden(!s.panelsHidden);
        return;
      }
      if (e.key === "Delete" || e.key === "Backspace") {
        if (s.activeDocument()?.selection.kind !== "none") {
          e.preventDefault();
          s.deleteSelectionPixels();
        }
        return;
      }
      if (e.key === "Enter" && s.cropBox) {
        e.preventDefault();
        s.cropToSelection();
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      const arrow = ARROWS[e.key];
      if (arrow && s.tool === "move" && s.screen === "editor") {
        e.preventDefault();
        const step = e.shiftKey ? 10 : 1;
        ops.nudge(arrow[0] * step, arrow[1] * step);
        return;
      }

      const key = keyOf(e);
      if (key === "x") return s.swapColors();
      if (key === "d") return s.resetColors();
      const tool = TOOL_KEYS[key];
      if (tool) {
        e.preventDefault();
        const group = groupForTool(tool);
        const sameGroup = group.picks.some((p) => p.tool === s.tool);
        if (group.picks.length > 1 && (e.shiftKey || sameGroup)) {
          const cur = currentPick(group);
          const i = Math.max(0, group.picks.findIndex((p) => p.id === cur.id));
          applyToolPick(group.picks[(i + 1) % group.picks.length]);
        } else {
          applyToolPick(currentPick(group));
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === "Space") ed().setSpacePan(false);
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, []);
}
