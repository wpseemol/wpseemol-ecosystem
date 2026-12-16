"use client";

import { useEditorStore } from "@/store/useEditorStore";
import type { ToolId } from "@/types/editor";

const TOOLS: { id: ToolId; label: string; key: string; group?: number }[] = [
  { id: "move", label: "Move", key: "V", group: 0 },
  { id: "marquee", label: "Marquee", key: "M", group: 0 },
  { id: "lasso", label: "Lasso", key: "L", group: 0 },
  { id: "wand", label: "Magic Wand", key: "W", group: 0 },
  { id: "crop", label: "Crop", key: "C", group: 1 },
  { id: "eyedropper", label: "Eyedropper", key: "I", group: 1 },
  { id: "heal", label: "Spot Heal", key: "J", group: 1 },
  { id: "clone", label: "Clone Stamp", key: "S", group: 1 },
  { id: "brush", label: "Brush", key: "B", group: 2 },
  { id: "eraser", label: "Eraser", key: "E", group: 2 },
  { id: "gradient", label: "Gradient", key: "G", group: 2 },
  { id: "bucket", label: "Paint Bucket", key: "G", group: 2 },
  { id: "blur", label: "Blur", key: "R", group: 2 },
  { id: "sharpen", label: "Sharpen", key: "R", group: 2 },
  { id: "text", label: "Text", key: "T", group: 3 },
  { id: "pen", label: "Pen", key: "P", group: 3 },
  { id: "shape", label: "Shape", key: "U", group: 3 },
  { id: "hand", label: "Hand", key: "H", group: 4 },
  { id: "zoom", label: "Zoom", key: "Z", group: 4 },
];

const ICONS: Record<ToolId, string> = {
  move: "✥",
  marquee: "⬚",
  lasso: "☽",
  wand: "✧",
  crop: "⬚",
  eyedropper: "✂",
  heal: "✚",
  clone: "◎",
  brush: "✎",
  eraser: "⌫",
  gradient: "▣",
  bucket: "▤",
  blur: "◉",
  sharpen: "▲",
  text: "T",
  pen: "✎",
  shape: "▭",
  hand: "✋",
  zoom: "⌕",
};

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
    <div className="flex w-12 shrink-0 flex-col items-center border-r border-line bg-elev py-1">
      <div className="flex flex-1 flex-col items-center gap-0.5 overflow-y-auto">
        {TOOLS.map((t, i) => {
          const prevGroup = i > 0 ? TOOLS[i - 1]?.group : undefined;
          const showGap =
            t.group !== undefined &&
            t.group > 0 &&
            t.group !== prevGroup;
          return (
            <div key={t.id} className={showGap ? "mt-1.5" : ""}>
              <button
                type="button"
                title={`${t.label} (${t.key})`}
                onClick={() => setTool(t.id)}
                className={`grid h-9 w-9 place-items-center rounded-md text-sm transition ${
                  tool === t.id
                    ? "bg-brand text-white shadow-sm"
                    : "text-body hover:bg-surface"
                }`}
              >
                <span className="font-mono text-xs leading-none">{ICONS[t.id]}</span>
              </button>
            </div>
          );
        })}
      </div>

      <div className="relative mt-2 mb-2 h-12 w-12">
        <button
          type="button"
          className="absolute left-1 top-1 h-7 w-7 rounded border border-line shadow"
          style={{ background: foreground }}
          title="Foreground"
          onClick={() => {
            const input = document.createElement("input");
            input.type = "color";
            input.value = foreground;
            input.oninput = () => setForeground(input.value);
            input.click();
          }}
        />
        <button
          type="button"
          className="absolute bottom-1 right-1 h-7 w-7 rounded border border-line shadow"
          style={{ background: background }}
          title="Background"
          onClick={() => {
            const input = document.createElement("input");
            input.type = "color";
            input.value = background;
            input.oninput = () => setBackground(input.value);
            input.click();
          }}
        />
        <button
          type="button"
          className="absolute right-0 top-0 text-[10px] text-muted hover:text-body"
          title="Swap (X)"
          onClick={swapColors}
        >
          ⇄
        </button>
        <button
          type="button"
          className="absolute bottom-0 left-0 text-[10px] text-muted hover:text-body"
          title="Reset (D)"
          onClick={resetColors}
        >
          ▢
        </button>
      </div>
    </div>
  );
}
