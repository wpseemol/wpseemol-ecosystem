"use client";

import { useEditorStore } from "@/store/useEditorStore";

export function OptionsBar() {
  const tool = useEditorStore((s) => s.tool);
  const opts = useEditorStore((s) => s.toolOptions);
  const setOpts = useEditorStore((s) => s.setToolOptions);
  const align = useEditorStore((s) => s.alignActiveLayer);
  const marqueeMode = useEditorStore((s) => s.marqueeMode);
  const setMarqueeMode = useEditorStore((s) => s.setMarqueeMode);
  const lassoMode = useEditorStore((s) => s.lassoMode);
  const setLassoMode = useEditorStore((s) => s.setLassoMode);

  return (
    <div className="flex h-9 shrink-0 items-center gap-3 overflow-x-auto border-b border-line bg-surface px-3 text-xs">
      <span className="font-semibold uppercase tracking-wide text-muted">
        {tool}
      </span>

      {tool === "move" && (
        <>
          <label className="flex items-center gap-1.5">
            <input
              type="checkbox"
              checked={opts.autoSelect}
              onChange={(e) => setOpts({ autoSelect: e.target.checked })}
            />
            Auto-Select
          </label>
          <label className="flex items-center gap-1.5">
            <input
              type="checkbox"
              checked={opts.showTransform}
              onChange={(e) => setOpts({ showTransform: e.target.checked })}
            />
            Transform Controls
          </label>
          <div className="flex gap-1">
            {(["left", "center", "right", "top", "middle", "bottom"] as const).map(
              (edge) => (
                <button
                  key={edge}
                  type="button"
                  onClick={() => align(edge)}
                  className="rounded border border-line bg-elev px-2 py-0.5 capitalize hover:border-brand"
                >
                  {edge}
                </button>
              ),
            )}
          </div>
        </>
      )}

      {tool === "marquee" && (
        <div className="flex gap-1">
          {(["rect", "ellipse"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMarqueeMode(m)}
              className={`rounded px-2 py-0.5 capitalize ${marqueeMode === m ? "bg-brand text-white" : "bg-elev"}`}
            >
              {m}
            </button>
          ))}
        </div>
      )}

      {tool === "lasso" && (
        <div className="flex gap-1">
          {(["free", "polygon"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setLassoMode(m)}
              className={`rounded px-2 py-0.5 capitalize ${lassoMode === m ? "bg-brand text-white" : "bg-elev"}`}
            >
              {m}
            </button>
          ))}
        </div>
      )}

      {(tool === "brush" ||
        tool === "eraser" ||
        tool === "heal" ||
        tool === "clone" ||
        tool === "blur" ||
        tool === "sharpen") && (
        <>
          <Num label="Size" value={opts.brushSize} min={1} max={500} onChange={(v) => setOpts({ brushSize: v })} />
          <Num label="Hardness" value={opts.brushHardness} min={0} max={100} onChange={(v) => setOpts({ brushHardness: v })} />
          <Num label="Opacity" value={opts.brushOpacity} min={1} max={100} onChange={(v) => setOpts({ brushOpacity: v })} />
          <Num label="Flow" value={opts.brushFlow} min={1} max={100} onChange={(v) => setOpts({ brushFlow: v })} />
        </>
      )}

      {tool === "text" && (
        <>
          <select
            value={opts.fontFamily}
            onChange={(e) => setOpts({ fontFamily: e.target.value })}
            className="rounded border border-line bg-elev px-2 py-0.5"
          >
            <option value="Manrope, sans-serif">Manrope</option>
            <option value="Bricolage Grotesque, sans-serif">Bricolage</option>
            <option value="JetBrains Mono, monospace">JetBrains Mono</option>
            <option value="Georgia, serif">Georgia</option>
          </select>
          <Num label="Size" value={opts.fontSize} min={8} max={400} onChange={(v) => setOpts({ fontSize: v })} />
          <button
            type="button"
            className={`rounded px-2 py-0.5 font-bold ${opts.fontBold ? "bg-brand text-white" : "bg-elev"}`}
            onClick={() => setOpts({ fontBold: !opts.fontBold })}
          >
            B
          </button>
          <button
            type="button"
            className={`rounded px-2 py-0.5 italic ${opts.fontItalic ? "bg-brand text-white" : "bg-elev"}`}
            onClick={() => setOpts({ fontItalic: !opts.fontItalic })}
          >
            I
          </button>
          {(["left", "center", "right"] as const).map((a) => (
            <button
              key={a}
              type="button"
              className={`rounded px-2 py-0.5 capitalize ${opts.textAlign === a ? "bg-brand text-white" : "bg-elev"}`}
              onClick={() => setOpts({ textAlign: a })}
            >
              {a}
            </button>
          ))}
          <input
            type="color"
            value={opts.textColor}
            onChange={(e) => setOpts({ textColor: e.target.value })}
            className="h-6 w-8 cursor-pointer rounded border border-line"
          />
        </>
      )}

      {tool === "shape" && (
        <>
          <select
            value={opts.shapeType}
            onChange={(e) =>
              setOpts({
                shapeType: e.target.value as typeof opts.shapeType,
              })
            }
            className="rounded border border-line bg-elev px-2 py-0.5"
          >
            <option value="rect">Rectangle</option>
            <option value="ellipse">Circle</option>
            <option value="line">Line</option>
            <option value="star">Star</option>
            <option value="polygon">Polygon</option>
          </select>
          <label className="flex items-center gap-1">
            Fill
            <input
              type="color"
              value={opts.shapeFill}
              onChange={(e) => setOpts({ shapeFill: e.target.value })}
            />
          </label>
          <label className="flex items-center gap-1">
            Stroke
            <input
              type="color"
              value={opts.shapeStroke}
              onChange={(e) => setOpts({ shapeStroke: e.target.value })}
            />
          </label>
          <Num
            label="Stroke W"
            value={opts.shapeStrokeWidth}
            min={0}
            max={64}
            onChange={(v) => setOpts({ shapeStrokeWidth: v })}
          />
          <Num
            label="Radius"
            value={opts.shapeCornerRadius}
            min={0}
            max={200}
            onChange={(v) => setOpts({ shapeCornerRadius: v })}
          />
        </>
      )}

      {(tool === "gradient" || tool === "bucket") && (
        <>
          {tool === "gradient" && (
            <select
              value={opts.gradientMode}
              onChange={(e) =>
                setOpts({
                  gradientMode: e.target.value as "linear" | "radial",
                })
              }
              className="rounded border border-line bg-elev px-2 py-0.5"
            >
              <option value="linear">Linear</option>
              <option value="radial">Radial</option>
            </select>
          )}
          <Num
            label="Tolerance"
            value={opts.fillTolerance}
            min={0}
            max={255}
            onChange={(v) => setOpts({ fillTolerance: v })}
          />
        </>
      )}

      {tool === "wand" && (
        <Num
          label="Tolerance"
          value={opts.wandTolerance}
          min={0}
          max={255}
          onChange={(v) => setOpts({ wandTolerance: v })}
        />
      )}

      {tool === "crop" && (
        <select
          value={opts.cropAspect}
          onChange={(e) =>
            setOpts({
              cropAspect: e.target.value as typeof opts.cropAspect,
            })
          }
          className="rounded border border-line bg-elev px-2 py-0.5"
        >
          <option value="free">Free</option>
          <option value="1:1">1:1</option>
          <option value="16:9">16:9</option>
          <option value="4:3">4:3</option>
          <option value="original">Original</option>
        </select>
      )}
    </div>
  );
}

function Num({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
}) {
  return (
    <label className="flex items-center gap-1 whitespace-nowrap">
      {label}
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(+e.target.value)}
        className="w-20"
      />
      <span className="w-8 font-mono text-muted">{value}</span>
    </label>
  );
}
