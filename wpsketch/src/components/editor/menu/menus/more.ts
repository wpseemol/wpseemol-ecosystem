import { openWebsite } from "@/lib/editor-ops";
import { installApp } from "@/lib/pwa-install";
import { ed, type MenuCtx } from "../context";
import { SEP, type MenuEntry } from "../types";

export function moreMenu(c: MenuCtx): MenuEntry[] {
  return [
    { label: "Language", children: [{ label: "English", checked: true }] },
    {
      label: "Theme",
      children: [
        { label: "Dark", checked: c.theme === "dark", action: () => c.setTheme("dark") },
        { label: "Light", checked: c.theme === "light", action: () => c.setTheme("light") },
      ],
    },
    { label: "Install wpSketch", disabled: !c.canInstall, action: () => void installApp() },
    { label: "Keyboard Shortcuts", action: () => ed().setActiveDialog({ kind: "shortcuts" }) },
    SEP,
    { label: "wpseemol Home", action: () => openWebsite() },
    { label: "All Tools", action: () => openWebsite("/tools") },
    { label: "Report a Bug", action: () => openWebsite("/contact") },
    { label: "About wpSketch", action: () => ed().setActiveDialog({ kind: "about" }) },
  ];
}
