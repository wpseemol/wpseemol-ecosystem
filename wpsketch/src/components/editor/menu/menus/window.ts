import type { RightFlyout } from "@/types/editor";
import { ed, run, type MenuCtx } from "../context";
import { SEP, type MenuEntry } from "../types";

export function windowMenu(c: MenuCtx): MenuEntry[] {
  const editing = c.screen === "editor";
  const docked = editing && !c.panelsHidden;

  const flyout = (label: string, id: RightFlyout): MenuEntry => ({
    label,
    checked: editing && c.activeFlyout === id,
    action: run(() => ed().setActiveFlyout(c.activeFlyout === id ? null : id)),
  });

  const top = (label: string, tab: "history" | "swatches"): MenuEntry => ({
    label,
    checked: docked && !c.collapsed.history && c.topTab === tab,
    action: run(() => {
      ed().setPanelsHidden(false);
      if (ed().panelsCollapsed.history) ed().togglePanel("history");
      ed().setTopTab(tab);
    }),
  });

  const bottom = (label: string, tab: "layers" | "channels" | "paths"): MenuEntry => ({
    label,
    checked: docked && !c.collapsed.layers && c.layerTab === tab,
    action: run(() => {
      ed().setPanelsHidden(false);
      if (ed().panelsCollapsed.layers) ed().togglePanel("layers");
      ed().setLayerTab(tab);
    }),
  });

  const off = (label: string): MenuEntry => ({ label, disabled: true });

  return [
    {
      label: "More",
      children: [
        { label: "Reset Panels", action: run(() => ed().resetPanels()) },
        { label: "Hide Panels", shortcut: "Tab", checked: c.panelsHidden, action: run(() => ed().setPanelsHidden(!c.panelsHidden)) },
        { label: "Ads Column", checked: !c.adCollapsed, action: () => ed().setAdCollapsed(!c.adCollapsed) },
      ],
    },
    SEP,
    off("Plugins"),
    SEP,
    off("Actions"),
    flyout("Adjustments", "adjust"),
    flyout("Brush", "brush"),
    bottom("Channels", "channels"),
    flyout("Character", "character"),
    off("Character Styles"),
    top("Color", "swatches"),
    off("Glyphs"),
    off("Histogram"),
    top("History", "history"),
    flyout("Info", "info"),
    bottom("Layers", "layers"),
    off("Timeline"),
    off("Layer Comps"),
    off("Navigator"),
    off("Notes"),
    off("Paragraph"),
    bottom("Paths", "paths"),
    off("Properties"),
    flyout("Style", "style"),
    top("Swatches", "swatches"),
    off("Tool Presets"),
    off("Vector Info"),
  ];
}
