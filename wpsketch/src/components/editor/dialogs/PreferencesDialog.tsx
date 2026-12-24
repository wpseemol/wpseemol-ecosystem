"use client";

import { useTheme } from "@/components/ThemeProvider";
import { useEditorStore } from "@/store/useEditorStore";
import { Check, chipCls, FormDialog } from "./shared";

export function PreferencesDialog({ onClose }: { onClose: () => void }) {
  const { theme, setTheme } = useTheme();
  const view = useEditorStore((s) => s.view);
  const adCollapsed = useEditorStore((s) => s.adCollapsed);
  const s = useEditorStore.getState;

  return (
    <FormDialog title="Preferences" description="Changes apply right away." formId="preferences" onClose={onClose}>
      <div>
        <span className="mb-1.5 block text-xs font-semibold text-body">Theme</span>
        <div className="grid grid-cols-2 gap-2">
          {(["dark", "light"] as const).map((t) => (
            <button key={t} type="button" onClick={() => setTheme(t)} className={`${chipCls(theme === t)} capitalize`}>
              {t}
            </button>
          ))}
        </div>
      </div>
      <div className="space-y-2.5">
        <Check label="Show rulers" checked={view.rulers} onChange={() => s().toggleRulers()} />
        <Check label="Show extras (guides, grid, edges)" checked={view.extras} onChange={() => s().toggleExtras()} />
        <Check label="Show grid" checked={view.show.grid} onChange={() => s().toggleShow("grid")} />
        <Check label="Snap while moving" checked={view.snap} onChange={() => s().toggleSnap()} />
        <Check label="Lock guides" checked={view.lockGuides} onChange={() => s().toggleLockGuides()} />
        <Check label="Show ads column" checked={!adCollapsed} onChange={(v) => s().setAdCollapsed(!v)} />
      </div>
    </FormDialog>
  );
}
