"use client";

import { useMenuContext } from "./context";
import { editMenu } from "./menus/edit";
import { fileMenu } from "./menus/file";
import { filterMenu } from "./menus/filter";
import { imageMenu } from "./menus/image";
import { layerMenu } from "./menus/layer";
import { moreMenu } from "./menus/more";
import { selectMenu } from "./menus/select";
import { viewMenu } from "./menus/view";
import { windowMenu } from "./menus/window";
import type { EditorMenu } from "./types";

/** All menu bar menus — shared by the desktop menu bar and the phone menu sheet. */
export function useEditorMenus(): EditorMenu[] {
  const c = useMenuContext();
  return [
    { key: "File", items: fileMenu(c) },
    { key: "Edit", items: editMenu(c) },
    { key: "Image", items: imageMenu(c) },
    { key: "Layer", items: layerMenu(c) },
    { key: "Select", items: selectMenu(c) },
    { key: "Filter", items: filterMenu(c) },
    { key: "View", items: viewMenu(c) },
    { key: "Window", items: windowMenu(c) },
    { key: "More", items: moreMenu(c) },
  ];
}
