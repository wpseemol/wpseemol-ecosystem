"use client";

import { FlairButton } from "@/components/FlairButton";
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import gsap from "gsap";
import { DEFAULT_PRESET_ID, PROJECT_PRESETS, TEMPLATES } from "@/data/presets";
import { useEditorStore } from "@/store/useEditorStore";
import type { BackgroundMode, ColorUnit } from "@/types/editor";

const CATEGORIES = ["Popular", "Social", "Print", "Photo", "Screen", "Mobile", "Ads"] as const;

const CHECKER: CSSProperties = {
  backgroundColor: "#fff",
  backgroundImage:
    "linear-gradient(45deg,#ccc 25%,transparent 25%),linear-gradient(-45deg,#ccc 25%,transparent 25%),linear-gradient(45deg,transparent 75%,#ccc 75%),linear-gradient(-45deg,transparent 75%,#ccc 75%)",
  backgroundSize: "12px 12px",
  backgroundPosition: "0 0,0 6px,6px -6px,-6px 0",
};

const SWATCHES = [
  "#f5f5f4",
  "#e5e7eb",
  "#6b7280",
  "#1f2937",
  "#ef4444",
  "#f97316",
  "#facc15",
  "#22c55e",
  "#14b8a6",
  "#1b63ff",
  "#8b5cf6",
  "#ec4899",
];

const HEX_RE = /^#[0-9a-f]{6}$/i;

function bgStyle(mode: BackgroundMode, color: string): CSSProperties {
  if (mode === "transparent") return CHECKER;
  if (mode === "white") return { backgroundColor: "#ffffff" };
  if (mode === "black") return { backgroundColor: "#000000" };
  return { backgroundColor: color };
}

export function NewProjectModal() {
  const open = useEditorStore((s) => s.newProjectOpen);
  const setOpen = useEditorStore((s) => s.setNewProjectOpen);
  const createDocument = useEditorStore((s) => s.createDocument);
  const openTemplate = useEditorStore((s) => s.openTemplate);
  const panelRef = useRef<HTMLDivElement>(null);

  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>("Popular");
  const [presetId, setPresetId] = useState<string | null>(DEFAULT_PRESET_ID);
  const [name, setName] = useState("New Project");
  const [width, setWidth] = useState(1920);
  const [height, setHeight] = useState(1080);
  const [unit, setUnit] = useState<ColorUnit>("px");
  const [dpi, setDpi] = useState(72);
  const [lockAspect, setLockAspect] = useState(true);
  const [aspect, setAspect] = useState(1920 / 1080);
  const [bgMode, setBgMode] = useState<BackgroundMode>("white");
  const [bgColor, setBgColor] = useState("#1b63ff");
  const [hexDraft, setHexDraft] = useState("#1b63ff");
  const [keyword, setKeyword] = useState("");
  const [withPhotos, setWithPhotos] = useState(false);
  const [withShapes, setWithShapes] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (panelRef.current) {
      gsap.fromTo(
        panelRef.current,
        { opacity: 0, scale: 0.96, y: 12 },
        { opacity: 1, scale: 1, y: 0, duration: 0.28, ease: "power3.out" },
      );
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, setOpen]);

  const presets = useMemo(
    () => PROJECT_PRESETS.filter((p) => p.category === category),
    [category],
  );

  const templates = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    return TEMPLATES.filter((t) => {
      if (category !== "Popular" && t.category !== category) return false;
      if (q && !`${t.title} ${t.category}`.toLowerCase().includes(q)) return false;
      if (withPhotos && !t.withPhotos) return false;
      if (withShapes && !t.withShapes) return false;
      return true;
    });
  }, [category, keyword, withPhotos, withShapes]);

  if (!open) return null;

  const pickColor = (hex: string) => {
    const c = hex.toLowerCase();
    setBgColor(c);
    setHexDraft(c);
    setBgMode("custom");
  };

  const previewScale = Math.min(200 / Math.max(width, 1), 80 / Math.max(height, 1));

  const setW = (v: number) => {
    setPresetId(null);
    setWidth(v);
    if (lockAspect) setHeight(Math.round(v / aspect));
  };
  const setH = (v: number) => {
    setPresetId(null);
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
    <div
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) setOpen(false);
      }}
      className="fixed inset-0 z-1200 flex items-end justify-center bg-black/50 backdrop-blur-sm md:items-center md:p-4"
    >
      <div
        ref={panelRef}
        className="flex h-[92dvh] w-full max-w-7xl flex-col overflow-y-auto rounded-t-3xl border border-line bg-elev shadow-2xl md:h-[min(760px,90vh)] md:flex-row md:overflow-hidden md:rounded-2xl"
      >
        {/* Templates */}
        <div className="flex max-h-72 w-full shrink-0 flex-col border-b border-line bg-surface md:max-h-none md:w-72 md:border-r md:border-b-0">
          <div className="border-b border-line p-3">
            <p className="mb-2 font-display text-sm font-semibold">Templates</p>
            <input
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="Keywords"
              aria-label="Search templates"
              className="mb-2 w-full rounded-md border border-line bg-elev px-2 py-1.5 text-xs outline-none focus:border-brand"
            />
            <label className="mr-3 inline-flex items-center gap-1.5 text-xs text-body">
              <input
                type="checkbox"
                checked={withShapes}
                onChange={(e) => setWithShapes(e.target.checked)}
              />
              With Symbols
            </label>
            <label className="inline-flex items-center gap-1.5 text-xs text-body">
              <input
                type="checkbox"
                checked={withPhotos}
                onChange={(e) => setWithPhotos(e.target.checked)}
              />
              With Photo
            </label>
          </div>
          <div className="grid min-h-0 flex-1 auto-rows-max grid-cols-2 content-start gap-2 overflow-y-auto p-3">
            {templates.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => openTemplate(t)}
                className="min-h-min overflow-hidden rounded-lg border border-line bg-elev text-left transition hover:border-brand"
              >
                <img src={t.preview} alt="" className="aspect-3/4 w-full bg-surface object-contain" />
                <div className="px-2 py-1.5">
                  <p className="truncate text-xs font-semibold text-body">{t.title}</p>
                  <p className="text-2xs text-muted">
                    {t.width} × {t.height}
                  </p>
                </div>
              </button>
            ))}
            {templates.length === 0 && (
              <p className="col-span-2 px-1 py-6 text-center text-xs text-muted">No templates match.</p>
            )}
          </div>
        </div>

        {/* Presets */}
        <div className="flex min-w-0 shrink-0 flex-col md:flex-1 md:shrink">
          <div className="sticky top-0 z-10 flex flex-wrap items-center gap-1 border-b border-line bg-elev px-3 py-2 md:static">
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
              className="sticky right-0 ml-auto grid h-7 w-7 shrink-0 place-items-center rounded-md bg-elev text-lg text-muted hover:bg-surface"
              onClick={() => setOpen(false)}
              aria-label="Close"
            >
              ×
            </button>
          </div>
          <div className="grid grid-cols-2 content-start gap-2 p-3 sm:grid-cols-3 md:flex-1 md:overflow-y-auto">
            {presets.map((p) => (
              <button
                key={p.id}
                type="button"
                aria-pressed={presetId === p.id}
                onClick={() => {
                  setPresetId(p.id);
                  setWidth(p.width);
                  setHeight(p.height);
                  setAspect(p.width / p.height);
                  setUnit("px");
                  if (p.category === "Print" || p.name.includes("300 dpi")) setDpi(300);
                  setName(p.id === DEFAULT_PRESET_ID ? "New Project" : p.name);
                }}
                className={`rounded-xl border p-3 text-left transition ${
                  presetId === p.id
                    ? "border-brand bg-elev ring-2 ring-brand/30"
                    : "border-line bg-surface hover:border-brand hover:bg-elev"
                }`}
              >
                <div className="mb-2 flex h-16 items-center justify-center">
                  <div
                    className="border border-line shadow-sm"
                    style={{
                      ...bgStyle(bgMode, bgColor),
                      height: p.height >= p.width ? 56 : undefined,
                      width: p.width > p.height ? "min(100%, 112px)" : undefined,
                      aspectRatio: `${p.width} / ${p.height}`,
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
        <div className="flex w-full shrink-0 flex-col border-t border-line bg-surface p-4 md:w-65 md:border-t-0 md:border-l">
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
          <p className="mb-1 text-xs text-muted">Background contents</p>
          <div className="mb-2 flex gap-1">
            {(
              [
                ["white", "White"],
                ["black", "Black"],
                ["transparent", "Transparent"],
              ] as const
            ).map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                aria-pressed={bgMode === mode}
                onClick={() => setBgMode(mode)}
                className={`flex flex-auto flex-col items-center gap-1 rounded-md border px-1.5 py-1.5 text-2xs font-semibold ${
                  bgMode === mode
                    ? "border-brand bg-brand/10 text-body"
                    : "border-line bg-elev text-muted hover:text-body"
                }`}
              >
                <span
                  className="h-4 w-full rounded-sm border border-line"
                  style={bgStyle(mode, bgColor)}
                />
                <span className="tracking-normal">{label}</span>
              </button>
            ))}
          </div>
          <div className="mb-2 grid grid-cols-6 gap-1">
            {SWATCHES.map((c) => (
              <button
                key={c}
                type="button"
                title={c}
                aria-label={`Background ${c}`}
                onClick={() => pickColor(c)}
                className={`h-6 rounded-md border transition hover:scale-105 ${
                  bgMode === "custom" && bgColor === c
                    ? "border-brand ring-2 ring-brand/40"
                    : "border-line"
                }`}
                style={{ backgroundColor: c }}
              />
            ))}
          </div>
          <div className="mb-3 flex items-center gap-2">
            <label
              className={`relative size-8 shrink-0 cursor-pointer overflow-hidden rounded-md border ${
                bgMode === "custom" ? "border-brand ring-2 ring-brand/40" : "border-line"
              }`}
              style={{ backgroundColor: bgColor }}
              title="Pick any color"
            >
              <input
                type="color"
                value={bgColor}
                onChange={(e) => pickColor(e.target.value)}
                className="absolute inset-0 size-full cursor-pointer opacity-0"
                aria-label="Pick any background color"
              />
            </label>
            <input
              value={hexDraft}
              maxLength={7}
              spellCheck={false}
              aria-label="Background hex color"
              onChange={(e) => {
                const v = e.target.value.startsWith("#") ? e.target.value : `#${e.target.value}`;
                setHexDraft(v);
                if (HEX_RE.test(v)) pickColor(v);
              }}
              onBlur={() => setHexDraft(bgColor)}
              className="min-w-0 flex-1 rounded-md border border-line bg-elev px-2 py-1.5 font-mono text-xs uppercase text-body outline-none focus:border-brand"
            />
          </div>
          <div className="mb-3 flex h-24 items-center justify-center rounded-md border border-line bg-elev p-2">
            <div
              className="border border-line shadow"
              style={{
                ...bgStyle(bgMode, bgColor),
                width: Math.max(4, Math.round(width * previewScale)),
                height: Math.max(4, Math.round(height * previewScale)),
              }}
              aria-label="Canvas preview"
            />
          </div>
          <p className="mb-1 text-xs text-muted">Color Mode</p>
          <p className="mb-4 rounded-md border border-line bg-elev px-2 py-1.5 text-sm">
            RGB 8-bit
          </p>
          <div className="mt-auto hidden md:block">
            <FlairButton onClick={create} variant="primary" className="w-full py-2.5! text-sm!">
              Create
            </FlairButton>
          </div>
        </div>
        <div className="sticky bottom-0 mt-auto border-t border-line bg-elev px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] md:hidden">
          <FlairButton onClick={create} variant="primary" className="w-full py-3! text-sm!">
            Create {width} × {height}
          </FlairButton>
        </div>
      </div>
    </div>
  );
}
