"use client";

import { useEffect } from "react";
import { useEditorStore } from "@/store/useEditorStore";
import type { ShapeLayerData, ShapeType } from "@/types/editor";
import { Check, IconBtn, RangeDrop, Sep } from "./controls";
import { Icon, type IconName } from "./icons";
import { activeToolIcon } from "./LeftToolbar";

const ALIGN: { edge: "left" | "center" | "right" | "top" | "middle" | "bottom"; icon: IconName; title: string }[] = [
  { edge: "left", icon: "alignLeft", title: "Align Left Edges" },
  { edge: "center", icon: "alignCenterH", title: "Center Horizontally" },
  { edge: "right", icon: "alignRight", title: "Align Right Edges" },
  { edge: "top", icon: "alignTop", title: "Align Top Edges" },
  { edge: "middle", icon: "alignMiddle", title: "Center Vertically" },
  { edge: "bottom", icon: "alignBottom", title: "Align Bottom Edges" },
];

export function OptionsBar() {
  const tool = useEditorStore((s) => s.tool);
  const opts = useEditorStore((s) => s.toolOptions);
  const setOpts = useEditorStore((s) => s.setToolOptions);
  const align = useEditorStore((s) => s.alignActiveLayer);
  const marqueeMode = useEditorStore((s) => s.marqueeMode);
  const setMarqueeMode = useEditorStore((s) => s.setMarqueeMode);
  const lassoMode = useEditorStore((s) => s.lassoMode);
  const setLassoMode = useEditorStore((s) => s.setLassoMode);
  const setDialog = useEditorStore((s) => s.setActiveDialog);
  const documents = useEditorStore((s) => s.documents);
  const activeDocumentId = useEditorStore((s) => s.activeDocumentId);
  const updateLayer = useEditorStore((s) => s.updateLayer);
  const activeDoc = documents.find((d) => d.id === activeDocumentId);
  const selectionDraft = useEditorStore((s) => s.selectionDraft);
  const activeLayer = activeDoc?.layers.find((l) => l.id === activeDoc.activeLayerId);
  const activeShape = activeLayer?.kind === "shape" && !activeLayer.locked ? activeLayer : null;

  useEffect(() => {
    if (!activeShape?.shape) return;
    const shape = activeShape.shape;
    setOpts({
      shapeType: shape.shape,
      shapeFill: shape.fill,
      shapeStroke: shape.stroke,
      shapeStrokeWidth: shape.strokeWidth,
      shapeCornerRadius: shape.cornerRadius,
    });
  }, [activeShape?.id, activeShape?.shape, setOpts]);

  const patchShape = (partial: Partial<ShapeLayerData>) => {
    const nextType = partial.shape ?? opts.shapeType;
    setOpts({
      ...(partial.shape ? { shapeType: partial.shape } : {}),
      ...(partial.fill ? { shapeFill: partial.fill } : {}),
      ...(partial.stroke ? { shapeStroke: partial.stroke } : {}),
      ...(partial.strokeWidth != null ? { shapeStrokeWidth: partial.strokeWidth } : {}),
      ...(partial.cornerRadius != null ? { shapeCornerRadius: partial.cornerRadius } : {}),
    });
    if (!activeShape?.shape) return;
    updateLayer(activeShape.id, {
      shape: {
        ...activeShape.shape,
        ...partial,
        points: nextType === "star" ? 5 : nextType === "polygon" ? 6 : activeShape.shape.points,
      },
    });
  };

  const painting =
    tool === "brush" || tool === "eraser" || tool === "heal" || tool === "clone" || tool === "blur" || tool === "sharpen";

  return (
    <div className="flex h-8 shrink-0 items-center border-b border-line bg-pp-app text-[13px] text-pp-text max-md:h-10">
      <div className="grid h-full w-11 shrink-0 place-items-center">
        <Icon name={activeToolIcon(tool, marqueeMode, lassoMode, opts.shapeType)} />
      </div>

      <div className="flex min-w-0 flex-1 items-center gap-4 overflow-x-auto pr-2 scrollbar-none">
        {tool === "move" && (
          <>
            <Check checked={opts.autoSelect} onChange={(v) => setOpts({ autoSelect: v })}>
              Auto-Select
            </Check>
            <select
              value={opts.autoSelectMode}
              disabled={!opts.autoSelect}
              onChange={(e) => setOpts({ autoSelectMode: e.target.value as "layer" | "group" })}
              className="pp-field w-20"
              aria-label="Auto-Select target"
              title="Auto-Select: pick the layer under the cursor, or the folder it is in"
            >
              <option value="layer">Layer</option>
              <option value="group">Group</option>
            </select>
            <Check checked={opts.showTransform} onChange={(v) => setOpts({ showTransform: v })}>
              Transform controls
            </Check>
            <span className="flex items-center gap-1">
              {ALIGN.map((a) => (
                <IconBtn key={a.edge} icon={a.icon} title={a.title} onClick={() => align(a.edge)} />
              ))}
            </span>
          </>
        )}

        {(tool === "marquee" || tool === "lasso" || tool === "wand") && (
          <>
            <span className="flex items-center gap-1">
              <IconBtn icon="selNew" title="Replace" active={opts.selectionMode === "new"} onClick={() => setOpts({ selectionMode: "new" })} />
              <IconBtn icon="selAdd" title="Unite" active={opts.selectionMode === "add"} onClick={() => setOpts({ selectionMode: "add" })} />
              <IconBtn icon="selSub" title="Subtract" active={opts.selectionMode === "subtract"} onClick={() => setOpts({ selectionMode: "subtract" })} />
              <IconBtn icon="selIsect" title="Intersect" active={opts.selectionMode === "intersect"} onClick={() => setOpts({ selectionMode: "intersect" })} />
              <IconBtn icon="selExclude" title="Exclude" active={opts.selectionMode === "exclude"} onClick={() => setOpts({ selectionMode: "exclude" })} />
            </span>
            <label className="flex items-center gap-1 whitespace-nowrap">
              Feather:
              <input
                type="number"
                min={0}
                max={250}
                value={opts.feather}
                onChange={(e) => setOpts({ feather: Math.max(0, Math.min(250, Number(e.target.value) || 0)) })}
                className="pp-field w-14"
                aria-label="Feather"
              />
              px
            </label>
            {(tool === "lasso" || tool === "wand" || (tool === "marquee" && marqueeMode === "ellipse")) && (
              <Check checked={opts.antiAlias} onChange={(v) => setOpts({ antiAlias: v })}>
                Anti-alias
              </Check>
            )}
            <button
              type="button"
              onClick={() => setDialog({ kind: "refineEdge" })}
              className="h-6 border border-line bg-pp-raise px-2 hover:bg-brand-600 hover:text-white"
            >
              Refine Edge
            </button>
            {tool === "marquee" && (
              <>
                <select
                  value={opts.marqueeStyle}
                  onChange={(e) => setOpts({ marqueeStyle: e.target.value as typeof opts.marqueeStyle })}
                  className="pp-field w-24"
                  aria-label="Marquee style"
                >
                  <option value="free">Free</option>
                  <option value="ratio">Fixed Ratio</option>
                  <option value="fixed">Fixed Size</option>
                </select>
                <label className="flex items-center gap-1">
                  W:
                  <input
                    type="number"
                    min={opts.marqueeStyle === "free" ? 0 : 1}
                    value={
                      opts.marqueeStyle === "free" && selectionDraft
                        ? Math.round(selectionDraft.w)
                        : opts.marqueeStyle === "free"
                          ? Math.round(activeDoc?.selection.bounds?.w ?? 0)
                          : opts.marqueeWidth
                    }
                    disabled={opts.marqueeStyle === "free"}
                    onChange={(e) => setOpts({ marqueeWidth: Math.max(1, Number(e.target.value) || 1) })}
                    className="pp-field w-14 disabled:opacity-50"
                    aria-label="Selection width"
                  />
                </label>
                <label className="flex items-center gap-1">
                  H:
                  <input
                    type="number"
                    min={opts.marqueeStyle === "free" ? 0 : 1}
                    value={
                      opts.marqueeStyle === "free" && selectionDraft
                        ? Math.round(selectionDraft.h)
                        : opts.marqueeStyle === "free"
                          ? Math.round(activeDoc?.selection.bounds?.h ?? 0)
                          : opts.marqueeHeight
                    }
                    disabled={opts.marqueeStyle === "free"}
                    onChange={(e) => setOpts({ marqueeHeight: Math.max(1, Number(e.target.value) || 1) })}
                    className="pp-field w-14 disabled:opacity-50"
                    aria-label="Selection height"
                  />
                </label>
              </>
            )}
          </>
        )}

        {tool === "marquee" && (
          <span className="flex items-center gap-1">
            <IconBtn icon="marquee" title="Rectangle" active={marqueeMode === "rect"} onClick={() => setMarqueeMode("rect")} />
            <IconBtn icon="ellipse" title="Ellipse" active={marqueeMode === "ellipse"} onClick={() => setMarqueeMode("ellipse")} />
          </span>
        )}

        {tool === "lasso" && (
          <span className="flex items-center gap-1">
            <IconBtn icon="lasso" title="Freehand" active={lassoMode === "free"} onClick={() => setLassoMode("free")} />
            <IconBtn icon="polygon" title="Polygonal" active={lassoMode === "polygon"} onClick={() => setLassoMode("polygon")} />
          </span>
        )}

        {painting && (
          <>
            <RangeDrop label="Size" unit="px" value={opts.brushSize} min={1} max={500} onChange={(v) => setOpts({ brushSize: v })} />
            <RangeDrop label="Hardness" unit="%" value={opts.brushHardness} min={0} max={100} onChange={(v) => setOpts({ brushHardness: v })} />
            <RangeDrop label="Opacity" unit="%" value={opts.brushOpacity} min={1} max={100} onChange={(v) => setOpts({ brushOpacity: v })} />
            <RangeDrop label="Flow" unit="%" value={opts.brushFlow} min={1} max={100} onChange={(v) => setOpts({ brushFlow: v })} />
          </>
        )}

        {tool === "text" && (
          <>
            <select
              value={opts.fontFamily}
              onChange={(e) => setOpts({ fontFamily: e.target.value })}
              className="pp-field w-36"
              aria-label="Font"
            >
              <option value="Manrope, sans-serif">Manrope</option>
              <option value="Bricolage Grotesque, sans-serif">Bricolage</option>
              <option value="JetBrains Mono, monospace">JetBrains Mono</option>
              <option value="Georgia, serif">Georgia</option>
            </select>
            <RangeDrop label="Size" unit="px" value={opts.fontSize} min={8} max={400} onChange={(v) => setOpts({ fontSize: v })} />
            <span className="flex items-center gap-1">
              <IconBtn icon="bold" title="Bold" active={opts.fontBold} onClick={() => setOpts({ fontBold: !opts.fontBold })} />
              <IconBtn icon="italic" title="Italic" active={opts.fontItalic} onClick={() => setOpts({ fontItalic: !opts.fontItalic })} />
            </span>
            <span className="flex items-center gap-1">
              <IconBtn icon="textLeft" title="Left align" active={opts.textAlign === "left"} onClick={() => setOpts({ textAlign: "left" })} />
              <IconBtn icon="textCenter" title="Center" active={opts.textAlign === "center"} onClick={() => setOpts({ textAlign: "center" })} />
              <IconBtn icon="textRight" title="Right align" active={opts.textAlign === "right"} onClick={() => setOpts({ textAlign: "right" })} />
            </span>
            <ColorChip label="Color" value={opts.textColor} onChange={(v) => setOpts({ textColor: v })} />
          </>
        )}

        {tool === "shape" && (
          <>
            <select
              value={opts.shapeType}
              onChange={(e) => patchShape({ shape: e.target.value as ShapeType })}
              className="pp-field w-28"
              aria-label="Shape"
            >
              <option value="rect">Rectangle</option>
              <option value="ellipse">Ellipse</option>
              <option value="line">Line</option>
              <option value="star">Star</option>
              <option value="polygon">Polygon</option>
            </select>
            <ColorChip label="Fill" value={opts.shapeFill} onChange={(v) => patchShape({ fill: v })} />
            <ColorChip label="Stroke" value={opts.shapeStroke} onChange={(v) => patchShape({ stroke: v })} />
            <RangeDrop label="Width" unit="px" value={opts.shapeStrokeWidth} min={0} max={64} onChange={(v) => patchShape({ strokeWidth: v })} />
            <RangeDrop label="Radius" unit="px" value={opts.shapeCornerRadius} min={0} max={200} onChange={(v) => patchShape({ cornerRadius: v })} />
          </>
        )}

        {(tool === "gradient" || tool === "bucket") && (
          <>
            {tool === "gradient" && (
              <select
                value={opts.gradientMode}
                onChange={(e) => setOpts({ gradientMode: e.target.value as "linear" | "radial" })}
                className="pp-field w-24"
                aria-label="Gradient type"
              >
                <option value="linear">Linear</option>
                <option value="radial">Radial</option>
              </select>
            )}
            <RangeDrop label="Tolerance" value={opts.fillTolerance} min={0} max={255} onChange={(v) => setOpts({ fillTolerance: v })} />
          </>
        )}

        {tool === "wand" && (
          <RangeDrop label="Tolerance" value={opts.wandTolerance} min={0} max={255} onChange={(v) => setOpts({ wandTolerance: v })} />
        )}

        {tool === "crop" && (
          <label className="flex items-center gap-1">
            Ratio:
            <select
              value={opts.cropAspect}
              onChange={(e) => setOpts({ cropAspect: e.target.value as typeof opts.cropAspect })}
              className="pp-field w-24"
            >
              <option value="free">Free</option>
              <option value="1:1">1:1</option>
              <option value="16:9">16:9</option>
              <option value="4:3">4:3</option>
              <option value="original">Original</option>
            </select>
          </label>
        )}

        {(tool === "eyedropper" || tool === "pen" || tool === "hand" || tool === "zoom") && (
          <>
            <Sep />
            <span className="text-pp-dim">
              {tool === "eyedropper" && "Click the canvas to pick the foreground color."}
              {tool === "pen" && "Drag on the canvas to draw a path."}
              {tool === "hand" && "Drag to pan. Hold Space with any tool to pan."}
              {tool === "zoom" && "Click to zoom in, Alt + click to zoom out. Ctrl + 0 fits the screen."}
            </span>
          </>
        )}
      </div>
    </div>
  );
}

function ColorChip({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="flex items-center gap-1 whitespace-nowrap">
      {label}:
      <span className="relative size-5.5 border border-line" style={{ background: value }}>
        <input
          type="color"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="absolute inset-0 size-full cursor-pointer opacity-0"
          aria-label={label}
        />
      </span>
    </label>
  );
}
