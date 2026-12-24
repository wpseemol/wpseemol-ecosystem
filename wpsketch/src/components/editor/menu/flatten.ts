import type { EditorMenu, MenuEntry } from "./types";

export type MenuCommand = {
  id: string;
  path: string;
  label: string;
  shortcut?: string;
  run: () => void;
};

/** Every enabled leaf item, for the command search box. */
export function flattenMenus(menus: EditorMenu[]): MenuCommand[] {
  const out: MenuCommand[] = [];
  const walk = (path: string, entries: MenuEntry[]) => {
    for (const e of entries) {
      if (e.type === "separator" || e.disabled) continue;
      if (e.children) walk(`${path} › ${e.label}`, e.children);
      else if (e.action) out.push({ id: `${path}:${e.label}`, path, label: e.label, shortcut: e.shortcut, run: e.action });
    }
  };
  menus.forEach((m) => walk(m.key, m.items));
  return out;
}
