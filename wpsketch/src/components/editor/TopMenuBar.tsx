"use client";

import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { useTheme } from "@/components/ThemeProvider";
import { signInKeepingWork } from "@/lib/sketch-cloud";
import { useEditorStore } from "@/store/useEditorStore";

type MenuKey =
  | "File"
  | "Edit"
  | "Image"
  | "Layer"
  | "Select"
  | "Filter"
  | "View"
  | "Window"
  | "More"
  | null;

export function TopMenuBar() {
  const [open, setOpen] = useState<MenuKey>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const barRef = useRef<HTMLDivElement>(null);
  const { user, label, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();

  const screen = useEditorStore((s) => s.screen);
  const setScreen = useEditorStore((s) => s.setScreen);
  const setNewProjectOpen = useEditorStore((s) => s.setNewProjectOpen);
  const setExportOpen = useEditorStore((s) => s.setExportOpen);
  const setCloudDialog = useEditorStore((s) => s.setCloudDialog);
  const activeDocument = useEditorStore((s) => s.activeDocument);
  const undo = useEditorStore((s) => s.undo);
  const redo = useEditorStore((s) => s.redo);
  const addRasterLayer = useEditorStore((s) => s.addRasterLayer);
  const duplicateLayer = useEditorStore((s) => s.duplicateLayer);
  const deleteLayer = useEditorStore((s) => s.deleteLayer);
  const clearSelection = useEditorStore((s) => s.clearSelection);
  const applyFilter = useEditorStore((s) => s.applyFilter);
  const setViewport = useEditorStore((s) => s.setViewport);
  const copyLayer = useEditorStore((s) => s.copyLayer);
  const pasteLayer = useEditorStore((s) => s.pasteLayer);
  const deleteSelectionPixels = useEditorStore((s) => s.deleteSelectionPixels);
  const togglePanel = useEditorStore((s) => s.togglePanel);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (!barRef.current?.contains(e.target as Node)) setOpen(null);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  const menus: { key: Exclude<MenuKey, null>; items: { label: string; action: () => void; danger?: boolean }[] }[] = [
    {
      key: "File",
      items: [
        { label: "New Project…", action: () => setNewProjectOpen(true) },
        { label: "Open…", action: () => document.getElementById("ps-file-input")?.click() },
        { label: "Open from Cloud…", action: () => setCloudDialog("open") },
        ...(screen === "editor"
          ? [{ label: "Save to Cloud… (Ctrl+S)", action: () => setCloudDialog("save") }]
          : []),
        { label: "Home Hub", action: () => setScreen("hub") },
        { label: "Export As… (Ctrl+Shift+S)", action: () => setExportOpen(true) },
      ],
    },
    {
      key: "Edit",
      items: [
        { label: "Undo", action: () => void undo() },
        { label: "Redo", action: () => void redo() },
        { label: "Copy Layer", action: () => copyLayer() },
        { label: "Paste Layer", action: () => pasteLayer() },
        { label: "Delete Selection", action: () => deleteSelectionPixels(), danger: true },
      ],
    },
    {
      key: "Image",
      items: [
        { label: "Adjustments → Brightness +20", action: () => void applyFilter("brightness", 20) },
        { label: "Adjustments → Contrast +20", action: () => void applyFilter("contrast", 20) },
        { label: "Adjustments → Hue +30", action: () => void applyFilter("hue", 30) },
        { label: "Adjustments → Saturation +20", action: () => void applyFilter("saturation", 20) },
        { label: "Grayscale", action: () => void applyFilter("grayscale") },
        { label: "Invert", action: () => void applyFilter("invert") },
      ],
    },
    {
      key: "Layer",
      items: [
        { label: "New Layer", action: () => addRasterLayer() },
        { label: "Duplicate Layer", action: () => duplicateLayer() },
        { label: "Delete Layer", action: () => deleteLayer(), danger: true },
      ],
    },
    {
      key: "Select",
      items: [
        { label: "Deselect (Ctrl+D)", action: () => clearSelection() },
      ],
    },
    {
      key: "Filter",
      items: [
        { label: "Gaussian Blur", action: () => void applyFilter("blur", 4) },
        { label: "Sharpen", action: () => void applyFilter("sharpen", 1) },
        { label: "Sepia", action: () => void applyFilter("sepia") },
        { label: "Vignette", action: () => void applyFilter("vignette", 0.55) },
      ],
    },
    {
      key: "View",
      items: [
        { label: "Zoom In", action: () => setViewport({ zoom: Math.min(8, (useEditorStore.getState().viewport.zoom || 1) * 1.15) }) },
        { label: "Zoom Out", action: () => setViewport({ zoom: Math.max(0.1, (useEditorStore.getState().viewport.zoom || 1) / 1.15) }) },
        { label: "Fit to Screen (Ctrl+0)", action: () => setViewport({ zoom: 1, panX: 0, panY: 0 }) },
        { label: theme === "dark" ? "Light Theme" : "Dark Theme", action: () => toggleTheme() },
      ],
    },
    {
      key: "Window",
      items: [
        { label: "Toggle History", action: () => togglePanel("history") },
        { label: "Toggle Swatches", action: () => togglePanel("swatches") },
        { label: "Toggle Adjustments", action: () => togglePanel("adjustments") },
        { label: "Toggle Layers", action: () => togglePanel("layers") },
      ],
    },
    {
      key: "More",
      items: [
        {
          label: "Keyboard Shortcuts",
          action: () =>
            alert(
              "V Move · B Brush · E Eraser · T Text · U Shape · H Hand · Z Zoom · Ctrl+Z Undo",
            ),
        },
        {
          label: "wpseemol Home",
          action: () => {
            const base = (
              process.env.NEXT_PUBLIC_WPSEEMOL_URL ||
              "https://www.wpseemol.site"
            ).replace(/\/+$/, "");
            window.open(base, "_blank", "noopener,noreferrer");
          },
        },
        {
          label: "All Tools",
          action: () => {
            const base = (
              process.env.NEXT_PUBLIC_WPSEEMOL_URL ||
              "https://www.wpseemol.site"
            ).replace(/\/+$/, "");
            window.open(`${base}/tools`, "_blank", "noopener,noreferrer");
          },
        },
      ],
    },
  ];

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) void document.documentElement.requestFullscreen();
    else void document.exitFullscreen();
  };

  return (
    <div
      ref={barRef}
      className="relative z-40 flex h-10 shrink-0 items-center gap-1 border-b border-line bg-elev px-2 text-sm"
    >
      <button
        type="button"
        onClick={() => setScreen("hub")}
        className="mr-1 flex items-center gap-2 rounded-md px-2 py-1 hover:bg-surface"
        title="Home"
      >
        <span className="grid h-5 w-5 place-items-center rounded bg-brand text-[10px] font-bold text-white">
          PS
        </span>
        <span className="hidden font-display text-xs font-semibold sm:inline">
          wpSketch
        </span>
      </button>

      {menus.map((menu) => (
        <div key={menu.key} className="relative">
          <button
            type="button"
            className={`rounded px-2 py-1 text-xs ${open === menu.key ? "bg-brand/15 text-brand-ink" : "text-body hover:bg-surface"}`}
            onClick={() => setOpen(open === menu.key ? null : menu.key)}
            onMouseEnter={() => open && setOpen(menu.key)}
          >
            {menu.key}
          </button>
          {open === menu.key && (
            <div className="absolute left-0 top-full mt-0.5 min-w-55 rounded-lg border border-line bg-elev py-1 shadow-lg">
              {menu.items.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  className={`block w-full px-3 py-1.5 text-left text-xs hover:bg-surface ${item.danger ? "text-danger" : "text-body"}`}
                  onClick={() => {
                    item.action();
                    setOpen(null);
                  }}
                  disabled={screen === "hub" && menu.key !== "File" && menu.key !== "View" && menu.key !== "More"}
                >
                  {item.label}
                </button>
              ))}
            </div>
          )}
        </div>
      ))}

      <div className="ml-auto flex items-center gap-1">
        {searchOpen ? (
          <input
            autoFocus
            placeholder="Search tools…"
            className="h-7 w-40 rounded-md border border-line bg-surface px-2 text-xs outline-none focus:border-brand"
            onBlur={() => setSearchOpen(false)}
          />
        ) : (
          <button
            type="button"
            className="rounded-md p-1.5 text-muted hover:bg-surface hover:text-body"
            onClick={() => setSearchOpen(true)}
            aria-label="Search"
          >
            <SearchIcon />
          </button>
        )}

        <button
          type="button"
          className="rounded-md p-1.5 text-muted hover:bg-surface hover:text-body"
          onClick={toggleFullscreen}
          aria-label="Fullscreen"
        >
          <FullscreenIcon />
        </button>

        {user ? (
          <div className="flex items-center gap-2 pl-1">
            <span className="hidden max-w-30 truncate text-xs text-muted sm:inline">
              {label}
            </span>
            <button
              type="button"
              onClick={() => void logout()}
              className="rounded-full bg-brand px-3 py-1 text-xs font-semibold text-white hover:bg-brand-600"
            >
              Account
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => void signInKeepingWork(activeDocument())}
            className="rounded-full bg-brand px-3 py-1 text-xs font-semibold text-white hover:bg-brand-600"
          >
            Sign in
          </button>
        )}
      </div>
    </div>
  );
}

function SearchIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="11" cy="11" r="7" />
      <path d="M20 20l-3.5-3.5" />
    </svg>
  );
}

function FullscreenIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M8 3H3v5M16 3h5v5M8 21H3v-5M16 21h5v-5" />
    </svg>
  );
}
