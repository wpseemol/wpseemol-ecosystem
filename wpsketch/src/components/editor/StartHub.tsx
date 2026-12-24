"use client";

import { FlairButton } from "@/components/FlairButton";
import { useCallback, useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { Logo } from "@/components/Logo";
import { useEditorStore } from "@/store/useEditorStore";
import { Icon, type IconName } from "./icons";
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
  const setCloudDialog = useEditorStore((s) => s.setCloudDialog);
  const openImageFile = useEditorStore((s) => s.openImageFile);
  const openProjectJson = useEditorStore((s) => s.openProjectJson);
  const dropRef = useRef<HTMLDivElement>(null);
  const heroRef = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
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
      setNotice(null);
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
        } else if (name.endsWith(".psd") || name.endsWith(".pdf")) {
          setNotice(
            `Direct ${name.endsWith(".psd") ? "PSD" : "PDF"} import is limited — export layers as PNG, WEBP, SVG, or WPPSD/JSON to open directly.`,
          );
        }
      }
    },
    [openImageFile, openProjectJson],
  );

  const openPicker = (accept?: string) => {
    if (accept) setAcceptFilter(accept);
    requestAnimationFrame(() => fileInputRef.current?.click());
  };

  const navItems: { id: HubNav; label: string; icon: IconName }[] = [
    { id: "home", label: "Home", icon: "home" },
    { id: "device", label: "This Device", icon: "monitor" },
    { id: "vault", label: "My Cloud Projects", icon: "cloud" },
    { id: "gdrive", label: "Cloud Drive", icon: "drive" },
    { id: "drop", label: "Pick any File", icon: "file" },
  ];

  const modes: { id: HubNav; label: string; icon: IconName }[] = [
    { id: "raster", label: "Raster Studio", icon: "brush" },
    { id: "vector", label: "Vector Mode", icon: "pen" },
    { id: "templates", label: "Templates", icon: "swatches" },
  ];

  const onNav = (id: HubNav) => {
    setHubNav(id);
    if (id === "device" || id === "drop") openPicker();
    if (id === "templates") setNewProjectOpen(true);
    if (id === "vault" || id === "gdrive") setCloudDialog("open");
    if (id === "raster") {
      useEditorStore.getState().ensureEditorOpen();
      useEditorStore.getState().setTool("brush");
    }
    if (id === "vector") {
      useEditorStore.getState().ensureEditorOpen();
      useEditorStore.getState().setTool("pen");
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden md:flex-row">
      <aside className="hidden w-52.5 shrink-0 flex-col border-r border-line bg-pp-app pt-8 md:flex text-[13px] text-pp-text">
        <nav className="flex flex-col">
          {[...navItems, ...modes].map((item, i) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onNav(item.id)}
              className={`flex h-9 items-center gap-3 px-4 text-left ${i === navItems.length ? "mt-4" : ""} ${
                hubNav === item.id
                  ? "bg-pp-sel shadow-[inset_3px_0_0_var(--brand-500)]"
                  : "hover:bg-pp-raise"
              }`}
            >
              <Icon name={item.icon} size={18} className="shrink-0" />
              {item.label}
            </button>
          ))}
        </nav>
      </aside>

      <div className="relative flex min-w-0 flex-1 flex-col overflow-auto bg-pp-deep">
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
            <Logo className="mb-4 size-16 rounded-2xl shadow-lg shadow-brand/25" />
            <h1 className="font-display text-4xl font-bold tracking-tight text-pp-text sm:text-5xl">
              wpSketch
            </h1>
            <p className="mt-2 max-w-md text-sm text-pp-dim">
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
                useEditorStore.getState().setActiveDialog({ kind: "shortcuts" });
              }}
            >
              Keyboard Shortcuts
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

          {notice && (
            <div className="relative mb-4 flex max-w-xl items-center justify-between gap-3 rounded-xl border border-line bg-elev px-4 py-2.5 text-xs text-body">
              <span>{notice}</span>
              <button
                type="button"
                onClick={() => setNotice(null)}
                className="rounded-md border border-line px-2 py-0.5 text-xs hover:bg-surface"
              >
                OK
              </button>
            </div>
          )}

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
            className={`relative flex w-full max-w-xl cursor-pointer flex-col items-center justify-center rounded-sm border px-6 py-14 transition ${
              dragging
                ? "border-brand bg-brand/10"
                : "border-pp-raise hover:border-brand/60"
            }`}
          >
            <p className="text-[15px] text-pp-dim">Drop any files here</p>
            <p className="mt-1 text-xs text-pp-dim/80">
              PNG, JPG, WEBP, SVG, JSON project — opens straight into the canvas
            </p>
          </div>

          <div data-hub-anim className="relative mt-8 flex flex-wrap justify-center gap-2">
            {FORMATS.map((f) => (
              <button
                key={f.label}
                type="button"
                onClick={() => openPicker(f.accept)}
                className="rounded-sm border border-pp-raise px-2.5 py-1 font-mono text-2xs font-semibold uppercase tracking-wide text-pp-dim transition hover:border-brand hover:text-pp-text"
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <nav
        aria-label="Start"
        className="grid shrink-0 grid-cols-5 border-t border-line bg-pp-app pb-[env(safe-area-inset-bottom)] text-pp-text md:hidden"
      >
        {(
          [
            { id: "home", label: "Home", icon: "home" },
            { id: "device", label: "Open", icon: "monitor" },
            { id: "new", label: "New", icon: "newDoc" },
            { id: "vault", label: "Cloud", icon: "cloud" },
            { id: "templates", label: "Templates", icon: "swatches" },
          ] as const
        ).map((t) =>
          t.id === "new" ? (
            <button key={t.id} type="button" onClick={() => setNewProjectOpen(true)} className="flex flex-col items-center justify-center" aria-label="New project">
              <span className="-mt-5 grid size-13 place-items-center rounded-2xl bg-brand-600 text-white shadow-lg shadow-brand/40 ring-4 ring-pp-app active:scale-95">
                <Icon name="newDoc" size={24} />
              </span>
              <span className="mt-0.5 text-2xs font-semibold">New</span>
            </button>
          ) : (
            <button
              key={t.id}
              type="button"
              onClick={() => onNav(t.id)}
              className={`flex h-15 flex-col items-center justify-center gap-1 text-2xs font-semibold ${
                hubNav === t.id ? "text-brand-400" : "text-pp-dim"
              }`}
            >
              <Icon name={t.icon} size={22} />
              {t.label}
            </button>
          ),
        )}
      </nav>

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
    <FlairButton
      onClick={onClick}
      variant={tone === "solid" ? "primary" : "stroke"}
      className={`px-5! py-2.5! text-sm! ${tone === "solid" ? "shadow-md shadow-brand/20" : "text-body"}`}
    >
      {children}
    </FlairButton>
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
    <FlairButton onClick={onClick} variant="ghost" className="px-3.5! py-1.5! text-xs! font-medium! text-muted">
      {children}
    </FlairButton>
  );
}
