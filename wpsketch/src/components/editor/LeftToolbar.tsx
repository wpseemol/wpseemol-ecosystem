"use client";

import { useEditorStore } from "@/store/useEditorStore";
import type { ToolId } from "@/types/editor";
import { Icon, type IconName } from "./icons";

export const TOOLS: { id: ToolId; label: string; key: string; icon: IconName }[] = [
  { id: "move", label: "Move Tool", key: "V", icon: "move" },
  { id: "marquee", label: "Rectangle Select", key: "M", icon: "marquee" },
  { id: "lasso", label: "Lasso Select", key: "L", icon: "lasso" },
  { id: "wand", label: "Magic Wand", key: "W", icon: "wand" },
  { id: "crop", label: "Crop Tool", key: "C", icon: "crop" },
  { id: "eyedropper", label: "Eyedropper", key: "I", icon: "eyedropper" },
  { id: "heal", label: "Spot Healing Brush", key: "J", icon: "heal" },
  { id: "brush", label: "Brush Tool", key: "B", icon: "brush" },
  { id: "clone", label: "Clone Stamp", key: "S", icon: "clone" },
  { id: "eraser", label: "Eraser Tool", key: "E", icon: "eraser" },
  { id: "gradient", label: "Gradient Tool", key: "G", icon: "gradient" },
  { id: "bucket", label: "Paint Bucket", key: "G", icon: "bucket" },
  { id: "blur", label: "Blur Tool", key: "R", icon: "blur" },
  { id: "sharpen", label: "Sharpen Tool", key: "R", icon: "sharpen" },
  { id: "text", label: "Type Tool", key: "T", icon: "text" },
  { id: "pen", label: "Pen", key: "P", icon: "pen" },
  { id: "shape", label: "Rectangle", key: "U", icon: "shape" },
  { id: "hand", label: "Hand Tool", key: "H", icon: "hand" },
  { id: "zoom", label: "Zoom Tool", key: "Z", icon: "zoom" },
];

export const TOOL_ICON = Object.fromEntries(TOOLS.map((t) => [t.id, t.icon])) as Record<ToolId, IconName>;

function pickColor(value: string, onPick: (v: string) => void) {
  const input = document.createElement("input");
  input.type = "color";
  input.value = value;
  input.oninput = () => onPick(input.value);
  input.click();
}

export function LeftToolbar() {
  const tool = useEditorStore((s) => s.tool);
  const setTool = useEditorStore((s) => s.setTool);
  const foreground = useEditorStore((s) => s.foreground);
  const background = useEditorStore((s) => s.background);
  const setForeground = useEditorStore((s) => s.setForeground);
  const setBackground = useEditorStore((s) => s.setBackground);
  const swapColors = useEditorStore((s) => s.swapColors);
  const resetColors = useEditorStore((s) => s.resetColors);

  return (
    <div className="flex w-9.5 shrink-0 flex-col overflow-y-auto bg-pp-app pt-1 scrollbar-none">
      {TOOLS.map((t) => {
        const active = tool === t.id;
        return (
          <button
            key={t.id}
            type="button"
            title={`${t.label} (${t.key})`}
            aria-label={t.label}
            aria-pressed={active}
            onClick={() => setTool(t.id)}
            className={`mb-0.5 grid h-7.25 shrink-0 place-items-center ${
              active
                ? "ml-0 w-8.75 bg-brand-600 text-white"
                : "ml-0.75 w-8 text-pp-text hover:bg-pp-raise"
            }`}
          >
            <Icon name={t.icon} />
          </button>
        );
      })}

      <div className="relative mx-auto mt-1.5 size-8.5 shrink-0">
        <button
          type="button"
          title="Background color"
          aria-label="Background color"
          className="absolute right-0 bottom-0 size-5 border border-pp-text/70"
          style={{ background }}
          onClick={() => pickColor(background, setBackground)}
        />
        <button
          type="button"
          title="Foreground color"
          aria-label="Foreground color"
          className="absolute top-0 left-0 size-5 border border-pp-text/70 shadow-[0_0_0_1px_var(--pp-app)]"
          style={{ background: foreground }}
          onClick={() => pickColor(foreground, setForeground)}
        />
        <button
          type="button"
          title="Swap colors (X)"
          aria-label="Swap colors"
          onClick={swapColors}
          className="absolute -top-0.5 -right-0.5 text-pp-text hover:text-brand-400"
        >
          <Icon name="swap" size={12} />
        </button>
        <button
          type="button"
          title="Default colors (D)"
          aria-label="Default colors"
          onClick={resetColors}
          className="absolute -bottom-0.5 -left-0.5 size-3"
        >
          <span className="absolute top-0 left-0 size-2 border border-pp-text/70 bg-black" />
          <span className="absolute right-0 bottom-0 size-2 border border-pp-text/70 bg-white" />
        </button>
      </div>
    </div>
  );
}
