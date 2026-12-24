"use client";

import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { useTheme } from "@/components/ThemeProvider";
import { FlairButton } from "@/components/FlairButton";
import { Logo } from "@/components/Logo";
import { signInKeepingWork } from "@/lib/sketch-cloud";
import { useEditorStore } from "@/store/useEditorStore";
import { Icon } from "./icons";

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

export type MenuItem = { label: string; action: () => void; danger?: boolean };
export type EditorMenu = { key: Exclude<MenuKey, null>; items: MenuItem[] };

/** Menu bar items, shared by the desktop menu bar and the phone menu sheet. */
export function useEditorMenus() {
  const { theme, toggleTheme } = useTheme();

  const screen = useEditorStore((s) => s.screen);
  const setScreen = useEditorStore((s) => s.setScreen);
  const setNewProjectOpen = useEditorStore((s) => s.setNewProjectOpen);
  const setExportOpen = useEditorStore((s) => s.setExportOpen);
  const setCloudDialog = useEditorStore((s) => s.setCloudDialog);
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

  const menus: EditorMenu[] = [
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
        { label: "History & Swatches", action: () => togglePanel("history") },
        { label: "Layers", action: () => togglePanel("layers") },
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

  return menus;
}

export function TopMenuBar() {
  const [open, setOpen] = useState<MenuKey>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const barRef = useRef<HTMLDivElement>(null);
  const { user, label, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const menus = useEditorMenus();

  const screen = useEditorStore((s) => s.screen);
  const setScreen = useEditorStore((s) => s.setScreen);
  const setCloudDialog = useEditorStore((s) => s.setCloudDialog);
  const activeDocument = useEditorStore((s) => s.activeDocument);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (!barRef.current?.contains(e.target as Node)) {
        setOpen(null);
        setAccountOpen(false);
      }
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) void document.documentElement.requestFullscreen();
    else void document.exitFullscreen();
  };

  const site = (process.env.NEXT_PUBLIC_WPSEEMOL_URL || "https://www.wpseemol.site").replace(/\/+$/, "");
  const links = [
    { label: "About", href: `${site}/about` },
    { label: "Report a bug", href: `${site}/contact` },
    { label: "Tools", href: `${site}/tools` },
    { label: "Projects", href: `${site}/projects` },
  ];

  return (
    <div
      ref={barRef}
      className="relative z-40 flex h-8.25 shrink-0 items-center border-b border-line bg-pp-app px-1 text-[13px] text-pp-text"
    >
      <button
        type="button"
        onClick={() => setScreen("hub")}
        className="mr-1 grid h-6.5 w-7 place-items-center hover:bg-pp-raise"
        title="wpSketch home"
        aria-label="wpSketch home"
      >
        <Logo className="size-4.5" />
      </button>

      {menus.map((menu) => (
        <div key={menu.key} className="relative">
          <button
            type="button"
            className={`h-5.75 px-1.5 ${open === menu.key ? "bg-pp-raise" : "hover:bg-pp-raise"}`}
            onClick={() => setOpen(open === menu.key ? null : menu.key)}
            onMouseEnter={() => open && setOpen(menu.key)}
          >
            {menu.key}
          </button>
          {open === menu.key && (
            <div className="absolute top-full left-0 z-50 mt-1 min-w-55 border border-line bg-pp-app py-1 shadow-2xl">
              {menu.items.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  className={`block h-6.5 w-full px-4 text-left hover:bg-brand-600 hover:text-white disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-current ${item.danger ? "text-danger" : ""}`}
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

      <span className="ml-2">
        {user ? (
          <span className="relative">
            <FlairButton
              onClick={() => setAccountOpen((o) => !o)}
              variant="primary"
              className="h-6.25! rounded-none! px-2! py-0! text-[13px]!"
              title={label ?? undefined}
            >
              Account
            </FlairButton>
            {accountOpen && (
              <div className="absolute top-full left-0 z-50 mt-1 min-w-55 border border-line bg-pp-app py-1 shadow-2xl">
                <p className="truncate px-4 py-1 text-pp-dim">{label}</p>
                {[
                  { label: "Open from Cloud…", action: () => setCloudDialog("open") },
                  ...(screen === "editor" ? [{ label: "Save to Cloud…", action: () => setCloudDialog("save") }] : []),
                  { label: "Sign out", action: () => void logout() },
                ].map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    className="block h-6.5 w-full px-4 text-left hover:bg-brand-600 hover:text-white"
                    onClick={() => {
                      item.action();
                      setAccountOpen(false);
                    }}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            )}
          </span>
        ) : (
          <FlairButton
            onClick={() => void signInKeepingWork(activeDocument())}
            variant="primary"
            className="h-6.25! rounded-none! px-2! py-0! text-[13px]!"
          >
            Account
          </FlairButton>
        )}
      </span>

      {searchOpen ? (
        <input
          autoFocus
          placeholder="Search tools…"
          className="pp-field ml-2 w-40"
          onBlur={() => setSearchOpen(false)}
        />
      ) : (
        <button
          type="button"
          className="ml-1.5 grid h-6.5 w-6.5 place-items-center hover:bg-pp-raise"
          onClick={() => setSearchOpen(true)}
          aria-label="Search"
          title="Search"
        >
          <Icon name="search" size={17} strokeWidth={1.8} />
        </button>
      )}
      <button
        type="button"
        className="grid h-6.5 w-6.5 place-items-center hover:bg-pp-raise"
        onClick={toggleFullscreen}
        aria-label="Fullscreen"
        title="Fullscreen"
      >
        <Icon name="fullscreen" size={17} strokeWidth={1.8} />
      </button>

      <div className="ml-auto hidden items-center md:flex">
        {links.map((l) => (
          <a key={l.label} href={l.href} target="_blank" rel="noreferrer" className="flex h-5.75 items-center px-1.5 hover:bg-pp-raise">
            {l.label}
          </a>
        ))}
        <button
          type="button"
          onClick={toggleTheme}
          className="ml-1 grid h-6.5 w-6.5 place-items-center hover:bg-pp-raise"
          aria-label={theme === "dark" ? "Light theme" : "Dark theme"}
          title={theme === "dark" ? "Light theme" : "Dark theme"}
        >
          <Icon name={theme === "dark" ? "sun" : "moon"} size={16} />
        </button>
      </div>
    </div>
  );
}
