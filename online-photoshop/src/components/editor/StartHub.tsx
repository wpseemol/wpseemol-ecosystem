"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { useEditorStore } from "@/store/useEditorStore";
import type { HubNav } from "@/types/editor";

const FORMATS: { label: string; accept: string }[] = [
  { label: ".PSD", accept: ".psd,image/vnd.adobe.photoshop" },
  { label: ".SVG", accept: "image/svg+xml,.svg" },
  { label: ".PNG", accept: "image/png,.png" },
  { label: ".JPG", accept: "image/jpeg,.jpg,.jpeg" },
  { label: ".WEBP", accept: "image/webp,.webp" },
  { label: ".PDF", accept: "application/pdf,.pdf" },
  { label: ".JSON", accept: "application/json,.json,.wppsd" },
  { label: "ANY", accept: "image/*,.json,.wppsd,.svg,.pdf,.psd" },
];

export function StartHub() {
  const hubNav = useEditorStore((s) => s.hubNav);
  const setHubNav = useEditorStore((s) => s.setHubNav);
  const setNewProjectOpen = useEditorStore((s) => s.setNewProjectOpen);
  const openImageFile = useEditorStore((s) => s.openImageFile);
  const openProjectJson = useEditorStore((s) => s.openProjectJson);
  const dropRef = useRef<HTMLDivElement>(null);
  const heroRef = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [acceptFilter, setAcceptFilter] = useState(FORMATS[FORMATS.length - 1].accept);

  useEffect(() => {
    if (!heroRef.current) return;
    gsap.fromTo(
      heroRef.current.querySelectorAll("[data-hub-anim]"),
      { opacity: 0, y: 16 },
      { opacity: 1, y: 0, duration: 0.45, stagger: 0.06, ease: "power3.out" },
    );
  }, []);

  const handleFiles = useCallback(
    async (files: FileList | File[]) => {
      const list = Array.from(files);
      for (const file of list) {
        const name = file.name.toLowerCase();
        if (name.endsWith(".json") || name.endsWith(".wppsd")) {
          await openProjectJson(file);
        } else if (
          file.type.startsWith("image/") ||
          /\.(png|jpe?g|webp|svg|gif|bmp)$/i.test(name)
        ) {
          await openImageFile(file);
        } else if (name.endsWith(".psd")) {
          // Smart fallback: open as blank + notify
          alert(
            "Basic PSD import: binary PSD parsing is limited. Try exporting layers as PNG/JSON, or open a raster preview if available.",
          );
        } else if (name.endsWith(".pdf")) {
          alert("PDF pages open as images in a future update. Export as PNG for now.");
        }
      }
    },
    [openImageFile, openProjectJson],
  );

  const openPicker = (accept?: string) => {
    if (accept) setAcceptFilter(accept);
    requestAnimationFrame(() => fileInputRef.current?.click());
  };

  const navItems: { id: HubNav; label: string }[] = [
    { id: "home", label: "Home" },
    { id: "device", label: "This Device" },
    { id: "vault", label: "Local Vault / PeaDrive" },
    { id: "gdrive", label: "Google Drive" },
    { id: "drop", label: "Drop any file" },
  ];

  const modes: { id: HubNav; label: string }[] = [
    { id: "raster", label: "Raster Studio" },
    { id: "vector", label: "Vector Mode" },
    { id: "templates", label: "Templates" },
  ];

  const onNav = (id: HubNav) => {
    setHubNav(id);
    if (id === "device" || id === "drop") openPicker();
    if (id === "templates") setNewProjectOpen(true);
    if (id === "gdrive") {
      alert("Google Drive connector stub — connect OAuth in a later release.");
    }
    if (id === "vault") {
      alert("Local Vault / PeaDrive: browser IndexedDB storage coming soon.");
    }
  };

  return (
    <div className="flex min-h-0 flex-1 overflow-hidden">
      <aside className="flex w-[220px] shrink-0 flex-col border-r border-line bg-elev">
        <nav className="flex flex-1 flex-col gap-0.5 p-2">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onNav(item.id)}
              className={`rounded-lg px-3 py-2 text-left text-sm transition ${
                hubNav === item.id
                  ? "bg-brand/15 font-semibold text-brand-ink"
                  : "text-body hover:bg-surface"
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>
        <div className="border-t border-line p-2">
          <p className="mb-1 px-2 text-2xs font-semibold uppercase tracking-[0.14em] text-muted">
            Mode
          </p>
          {modes.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => onNav(m.id)}
              className={`mb-0.5 w-full rounded-lg px-3 py-2 text-left text-sm ${
                hubNav === m.id
                  ? "bg-brand text-white"
                  : "text-muted hover:bg-surface hover:text-body"
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </aside>

      <div className="relative flex min-w-0 flex-1 flex-col overflow-auto">
        <div
          ref={heroRef}
          className="relative mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center px-6 py-10"
        >
          <div
            className="pointer-events-none absolute inset-0 opacity-60"
            style={{
              background:
                "radial-gradient(ellipse 80% 50% at 50% 0%, color-mix(in srgb, var(--brand-500) 18%, transparent), transparent 70%)",
            }}
          />

          <div data-hub-anim className="relative mb-6 flex flex-col items-center text-center">
            <div className="mb-4 grid h-16 w-16 place-items-center rounded-2xl bg-brand shadow-lg shadow-brand/25">
              <span className="font-display text-2xl font-bold text-white">PS</span>
            </div>
            <h1 className="font-display text-4xl font-bold tracking-tight text-body sm:text-5xl">
              Online Photoshop
            </h1>
            <p className="mt-2 max-w-md text-sm text-muted">
              Multi-layer photo &amp; graphic editor in the browser — raster, vector, and templates.
            </p>
          </div>

          <div data-hub-anim className="relative mb-3 flex flex-wrap justify-center gap-2">
            <PrimaryBtn onClick={() => setNewProjectOpen(true)}>New Project</PrimaryBtn>
            <PrimaryBtn onClick={() => openPicker()} tone="ghost">
              Open From Computer
            </PrimaryBtn>
            <PrimaryBtn onClick={() => setNewProjectOpen(true)} tone="ghost">
              Templates
            </PrimaryBtn>
          </div>

          <div data-hub-anim className="relative mb-8 flex flex-wrap justify-center gap-2">
            <SecondaryBtn
              onClick={() => {
                alert("PWA install: use your browser’s Install App prompt when available.");
              }}
            >
              Install App (PWA)
            </SecondaryBtn>
            <SecondaryBtn
              onClick={() => {
                useEditorStore.getState().createDocument({
                  name: "AI Generate",
                  width: 1024,
                  height: 1024,
                  dpi: 72,
                  background: { mode: "custom", color: "#1b63ff" },
                });
              }}
            >
              AI / Procedural Generate
            </SecondaryBtn>
            <SecondaryBtn
              onClick={() => {
                useEditorStore.getState().createDocument({
                  name: "Quick Effects",
                  width: 1280,
                  height: 720,
                  dpi: 72,
                  background: { mode: "white", color: "#fff" },
                });
              }}
            >
              Quick Effects
            </SecondaryBtn>
          </div>

          <div
            ref={dropRef}
            data-hub-anim
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              if (e.dataTransfer.files?.length) void handleFiles(e.dataTransfer.files);
            }}
            onClick={() => openPicker()}
            className={`relative flex w-full max-w-xl cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-14 transition ${
              dragging
                ? "border-brand bg-brand/10"
                : "border-line bg-elev/80 hover:border-brand/50 hover:bg-surface"
            }`}
          >
            <p className="font-display text-lg text-body">Drop any files here</p>
            <p className="mt-1 text-xs text-muted">
              PNG, JPG, WEBP, SVG, JSON project — opens straight into the canvas
            </p>
          </div>

          <div data-hub-anim className="relative mt-8 flex flex-wrap justify-center gap-2">
            {FORMATS.map((f) => (
              <button
                key={f.label}
                type="button"
                onClick={() => openPicker(f.accept)}
                className="rounded-md border border-line bg-elev px-2.5 py-1 font-mono text-2xs font-semibold uppercase tracking-wide text-muted transition hover:border-brand hover:text-brand-ink"
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <input
        id="ps-file-input"
        ref={fileInputRef}
        type="file"
        accept={acceptFilter}
        className="hidden"
        multiple
        onChange={(e) => {
          if (e.target.files?.length) void handleFiles(e.target.files);
          e.target.value = "";
        }}
      />
    </div>
  );
}

function PrimaryBtn({
  children,
  onClick,
  tone = "solid",
}: {
  children: React.ReactNode;
  onClick: () => void;
  tone?: "solid" | "ghost";
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={
        tone === "solid"
          ? "rounded-full bg-brand px-5 py-2.5 text-sm font-semibold text-white shadow-md shadow-brand/20 transition hover:bg-brand-600"
          : "rounded-full border border-line bg-elev px-5 py-2.5 text-sm font-semibold text-body transition hover:border-brand hover:text-brand-ink"
      }
    >
      {children}
    </button>
  );
}

function SecondaryBtn({
  children,
  onClick,
}: {
  children: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded-full bg-surface px-3.5 py-1.5 text-xs font-medium text-muted transition hover:bg-elev hover:text-body"
    >
      {children}
    </button>
  );
}
