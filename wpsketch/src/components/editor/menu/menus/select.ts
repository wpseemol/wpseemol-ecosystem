import * as ops from "@/lib/editor-ops";
import { ed, run, type MenuCtx } from "../context";
import { SEP, type MenuEntry } from "../types";

export function selectMenu(c: MenuCtx): MenuEntry[] {
  const sel = c.hasSelection;
  return [
    { label: "All", shortcut: "Ctrl + A", action: run(() => ed().selectAll()) },
    { label: "Deselect", shortcut: "Ctrl + D", disabled: !sel, action: () => ed().clearSelection() },
    { label: "Inverse", shortcut: "Shift+Ctrl + I", disabled: true },
    SEP,
    { label: "Remove BG", disabled: true },
    { label: "Color Range...", action: run(() => ed().setTool("wand")) },
    { label: "Magic Cut...", disabled: true },
    { label: "Subject", disabled: !c.layer, action: () => ed().selectLayerBounds() },
    SEP,
    { label: "Refine Edge...", disabled: true },
    {
      label: "Modify",
      disabled: !sel,
      children: [
        { label: "Expand 4 px", action: () => ed().modifySelection(4) },
        { label: "Expand 16 px", action: () => ed().modifySelection(16) },
        { label: "Contract 4 px", action: () => ed().modifySelection(-4) },
        { label: "Contract 16 px", action: () => ed().modifySelection(-16) },
      ],
    },
    SEP,
    { label: "Grow", disabled: !sel, action: () => ed().modifySelection(2) },
    { label: "Similar", disabled: true },
    SEP,
    { label: "Transform Selection", disabled: true },
    SEP,
    { label: "Quick Mask Mode", shortcut: "Q", disabled: true },
    SEP,
    { label: "Load Selection", disabled: !c.lastSelection, action: () => ed().reselect() },
    { label: "Save Selection", disabled: !sel, action: ops.saveSelection },
  ];
}
