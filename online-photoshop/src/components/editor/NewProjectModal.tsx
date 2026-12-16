"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";
import { PROJECT_PRESETS, TEMPLATES } from "@/data/presets";
import { useEditorStore } from "@/store/useEditorStore";
import type { BackgroundMode, ColorUnit } from "@/types/editor";

const CATEGORIES = ["Social", "Print", "Photo", "Screen", "Mobile", "Ads"] as const;

export function NewProjectModal() {
  const open = useEditorStore((s) => s.newProjectOpen);
  const setOpen = useEditorStore((s) => s.setNewProjectOpen);
  const createDocument = useEditorStore((s) => s.createDocument);
  const openTemplate = useEditorStore((s) => s.openTemplate);
  const panelRef = useRef<HTMLDivElement>(null);

  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>("Social");
  const [name, setName] = useState("New Project");
  const [width, setWidth] = useState(1920);
  const [height, setHeight] = useState(1080);
  const [unit, setUnit] = useState<ColorUnit>("px");
  const [dpi, setDpi] = useState(72);
  const [lockAspect, setLockAspect] = useState(true);
  const [aspect, setAspect] = useState(1920 / 1080);
  const [bgMode, setBgMode] = useState<BackgroundMode>("white");
  const [bgColor, setBgColor] = useState("#ffffff");
  const [keyword, setKeyword] = useState("");
  const [withPhotos, setWithPhotos] = useState(false);
  const [withShapes, setWithShapes] = useState(false);

  useEffect(() => {
    if (!open || !panelRef.current) return;
    gsap.fromTo(
      panelRef.current,
      { opacity: 0, scale: 0.96, y: 12 },
      { opacity: 1, scale: 1, y: 0, duration: 0.28, ease: "power3.out" },
    );
  }, [open]);

  const presets = useMemo(
    () => PROJECT_PRESETS.filter((p) => p.category === category),
    [category],
  );

  const templates = useMemo(() => {
    return TEMPLATES.filter((t) => {
      if (keyword && !t.title.toLowerCase().includes(keyword.toLowerCase())) return false;
      if (withPhotos && !t.withPhotos) return false;
      if (withShapes && !t.withShapes) return false;
      return true;
    });
  }, [keyword, withPhotos, withShapes]);

  if (!open) return null;

  const setW = (v: number) => {
    setWidth(v);
    if (lockAspect) setHeight(Math.round(v / aspect));
  };
  const setH = (v: number) => {
    setHeight(v);
    if (lockAspect) setWidth(Math.round(v * aspect));
  };

  const toPixels = (value: number, u: ColorUnit) => {
    if (u === "px") return Math.round(value);
    if (u === "in") return Math.round(value * dpi);
    return Math.round((value / 25.4) * dpi);
  };

  const create = () => {
    createDocument({
      name: name || "New Project",
      width: toPixels(width, unit === "px" ? "px" : unit),
      height: toPixels(height, unit === "px" ? "px" : unit),
      dpi,
      background: {
        mode: bgMode,
        color: bgColor,
      },
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
      <div
        ref={panelRef}
        className="flex h-[min(720px,90vh)] w-full max-w-6xl overflow-hidden rounded-2xl border border-line bg-elev shadow-2xl"
      >
        {/* Templates */}
        <div className="flex w-[280px] shrink-0 flex-col border-r border-line bg-surface">
          <div className="border-b border-line p-3">
            <p className="mb-2 font-display text-sm font-semibold">Templates</p>
            <input
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="Keywords"
              className="mb-2 w-full rounded-md border border-line bg-elev px-2 py-1.5 text-xs outline-none focus:border-brand"
            />
            <label className="mr-3 inline-flex items-center gap-1.5 text-xs text-muted">
              <input
                type="checkbox"
                checked={withPhotos}
                onChange={(e) => setWithPhotos(e.target.checked)}
              />
              With Photos
            </label>
            <label className="inline-flex items-center gap-1.5 text-xs text-muted">
              <input
                type="checkbox"
                checked={withShapes}
                onChange={(e) => setWithShapes(e.target.checked)}
              />
              With Shapes
            </label>
          </div>
          <div className="flex-1 space-y-2 overflow-y-auto p-3">
            {templates.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => openTemplate(t)}
                className="w-full overflow-hidden rounded-xl border border-line bg-elev text-left transition hover:border-brand"
              >
                <div
                  className="h-20 w-full"
                  style={{ background: t.thumbnail }}
                />
                <div className="px-2.5 py-2">
                  <p className="text-xs font-semibold text-body">{t.title}</p>
                  <p className="text-2xs text-muted">
                    {t.width} × {t.height}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Presets */}
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex items-center gap-1 overflow-x-auto border-b border-line px-3 py-2">
            {CATEGORIES.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCategory(c)}
                className={`rounded-full px-3 py-1 text-xs font-semibold ${
                  category === c
                    ? "bg-brand text-white"
                    : "text-muted hover:bg-surface hover:text-body"
                }`}
              >
                {c}
              </button>
            ))}
            <button
              type="button"
              className="ml-auto rounded-md px-2 py-1 text-lg text-muted hover:bg-surface"
              onClick={() => setOpen(false)}
              aria-label="Close"
            >
              ×
            </button>
          </div>
          <div className="grid flex-1 grid-cols-2 gap-2 overflow-y-auto p-3 sm:grid-cols-3">
            {presets.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setWidth(p.width);
                  setHeight(p.height);
                  setAspect(p.width / p.height);
                  setUnit("px");
                  setName(p.name);
                }}
                className="rounded-xl border border-line bg-surface p-3 text-left transition hover:border-brand hover:bg-elev"
              >
                <div className="mb-2 flex h-16 items-center justify-center">
                  <div
                    className="border border-brand/40 bg-brand/10"
                    style={{
                      width: `${Math.min(100, (p.width / Math.max(p.width, p.height)) * 100)}%`,
                      height: `${Math.min(100, (p.height / Math.max(p.width, p.height)) * 100)}%`,
                      aspectRatio: `${p.width} / ${p.height}`,
                      maxHeight: 56,
                    }}
                  />
                </div>
                <p className="text-xs font-semibold text-body">{p.name}</p>
                <p className="font-mono text-2xs text-muted">
                  {p.width} × {p.height} px
                </p>
              </button>
            ))}
          </div>
        </div>

        {/* Settings */}
        <div className="flex w-[260px] shrink-0 flex-col border-l border-line bg-surface p-4">
          <p className="mb-3 font-display text-sm font-semibold">Document</p>
          <label className="mb-3 block text-xs text-muted">
            Name
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 w-full rounded-md border border-line bg-elev px-2 py-1.5 text-sm text-body outline-none focus:border-brand"
            />
          </label>
          <div className="mb-2 flex items-end gap-2">
            <label className="flex-1 text-xs text-muted">
              Width
              <input
                type="number"
                value={width}
                onChange={(e) => setW(+e.target.value || 1)}
                className="mt-1 w-full rounded-md border border-line bg-elev px-2 py-1.5 text-sm outline-none focus:border-brand"
              />
            </label>
            <button
              type="button"
              title="Lock aspect"
              onClick={() => {
                setLockAspect(!lockAspect);
                setAspect(width / height);
              }}
              className={`mb-0.5 rounded border px-2 py-1.5 text-xs ${lockAspect ? "border-brand text-brand" : "border-line text-muted"}`}
            >
              🔗
            </button>
            <label className="flex-1 text-xs text-muted">
              Height
              <input
                type="number"
                value={height}
                onChange={(e) => setH(+e.target.value || 1)}
                className="mt-1 w-full rounded-md border border-line bg-elev px-2 py-1.5 text-sm outline-none focus:border-brand"
              />
            </label>
          </div>
          <label className="mb-3 block text-xs text-muted">
            Units
            <select
              value={unit}
              onChange={(e) => setUnit(e.target.value as ColorUnit)}
              className="mt-1 w-full rounded-md border border-line bg-elev px-2 py-1.5 text-sm outline-none"
            >
              <option value="px">Pixels</option>
              <option value="in">Inches</option>
              <option value="mm">mm</option>
            </select>
          </label>
          <label className="mb-3 block text-xs text-muted">
            DPI
            <select
              value={dpi}
              onChange={(e) => setDpi(+e.target.value)}
              className="mt-1 w-full rounded-md border border-line bg-elev px-2 py-1.5 text-sm outline-none"
            >
              <option value={72}>72</option>
              <option value={150}>150</option>
              <option value={300}>300</option>
            </select>
          </label>
          <p className="mb-1 text-xs text-muted">Background</p>
          <div className="mb-3 flex flex-wrap gap-1">
            {(
              [
                ["white", "White"],
                ["transparent", "Transparent"],
                ["black", "Black"],
                ["custom", "Custom"],
              ] as const
            ).map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                onClick={() => setBgMode(mode)}
                className={`rounded-md px-2 py-1 text-2xs font-semibold ${
                  bgMode === mode ? "bg-brand text-white" : "bg-elev text-muted"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          {bgMode === "custom" && (
            <input
              type="color"
              value={bgColor}
              onChange={(e) => setBgColor(e.target.value)}
              className="mb-3 h-8 w-full cursor-pointer rounded border border-line"
            />
          )}
          {bgMode === "transparent" && (
            <div
              className="mb-3 h-8 rounded border border-line"
              style={{
                backgroundImage:
                  "linear-gradient(45deg,#ccc 25%,transparent 25%),linear-gradient(-45deg,#ccc 25%,transparent 25%),linear-gradient(45deg,transparent 75%,#ccc 75%),linear-gradient(-45deg,transparent 75%,#ccc 75%)",
                backgroundSize: "12px 12px",
                backgroundPosition: "0 0,0 6px,6px -6px,-6px 0",
              }}
            />
          )}
          <p className="mb-1 text-xs text-muted">Color Mode</p>
          <p className="mb-4 rounded-md border border-line bg-elev px-2 py-1.5 text-sm">
            RGB 8-bit
          </p>
          <button
            type="button"
            onClick={create}
            className="mt-auto rounded-full bg-brand py-2.5 text-sm font-semibold text-white hover:bg-brand-600"
          >
            Create
          </button>
        </div>
      </div>
    </div>
  );
}
