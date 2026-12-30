"use client";

import { TOOL_GROUPS } from "@/lib/tool-groups";
import { useEditorStore } from "@/store/useEditorStore";
import type { ToolId } from "@/types/editor";
import { Icon, type IconName } from "./icons";
import { ToolSlotButton } from "./ToolFlyout";
import { ALL_TOOL_PICKS, pickMatches } from "@/lib/tool-groups";

export const TOOLS: { id: ToolId; label: string; key: string; icon: IconName }[] = ALL_TOOL_PICKS.map((p) => ({
  id: p.tool,
  label: p.label,
  key: p.key,
  icon: p.icon,
}));

export const TOOL_ICON = Object.fromEntries(ALL_TOOL_PICKS.map((t) => [t.tool, t.icon])) as Record<ToolId, IconName>;

export function activeToolIcon(
  tool: ToolId,
  marqueeMode: "rect" | "ellipse",
  lassoMode: "free" | "polygon",
  shapeType: string,
): IconName {
  const pick = ALL_TOOL_PICKS.find((p) => pickMatches(p, tool, marqueeMode, lassoMode, shapeType as never));
  return pick?.icon ?? TOOL_ICON[tool];
}

function pickColor(value: string, onPick: (v: string) => void) {
  const input = document.createElement("input");
  input.type = "color";
  input.value = value;
  input.oninput = () => onPick(input.value);
  input.click();
}

export function LeftToolbar() {
  const foreground = useEditorStore((s) => s.foreground);
  const background = useEditorStore((s) => s.background);
  const setForeground = useEditorStore((s) => s.setForeground);
  const setBackground = useEditorStore((s) => s.setBackground);
  const swapColors = useEditorStore((s) => s.swapColors);
  const resetColors = useEditorStore((s) => s.resetColors);

  return (
    <div className="flex w-9.5 shrink-0 flex-col overflow-y-auto border-r border-line bg-pp-app pt-1 scrollbar-none">
      {TOOL_GROUPS.map((group) => (
        <ToolSlotButton key={group.id} group={group} />
      ))}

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
