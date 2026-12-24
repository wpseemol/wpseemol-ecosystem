"use client";

import { useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { useTheme } from "@/components/ThemeProvider";
import { Logo } from "@/components/Logo";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { signInKeepingWork } from "@/lib/sketch-cloud";
import { useEditorStore } from "@/store/useEditorStore";
import { Icon, type IconName } from "./icons";
import { TOOLS } from "./LeftToolbar";
import { OptionsBar } from "./OptionsBar";
import {
  AdjustPanel,
  BrushPanel,
  CharacterPanel,
  HistoryList,
  InfoPanel,
  LayersPanel,
  StylePanel,
  SwatchGrid,
} from "./RightPanels";
import { type MenuEntry, useEditorMenus } from "./TopMenuBar";

/** Phone app bar: home · document title · undo / redo · menu. */
export function MobileTopBar() {
  const screen = useEditorStore((s) => s.screen);
  const setScreen = useEditorStore((s) => s.setScreen);
  const undo = useEditorStore((s) => s.undo);
  const redo = useEditorStore((s) => s.redo);
  const historyIndex = useEditorStore((s) => s.historyIndex);
  const historyLen = useEditorStore((s) => s.history.length);
  const docName = useEditorStore((s) => s.documents.find((d) => d.id === s.activeDocumentId)?.name);
  const [menuOpen, setMenuOpen] = useState(false);
  const editing = screen === "editor";

  return (
    <header className="flex shrink-0 items-center gap-1 border-b border-line bg-pp-app px-1.5 pt-[env(safe-area-inset-top)] text-pp-text">
      <div className="flex h-12 w-full items-center gap-1">
        <button
          type="button"
          onClick={() => setScreen("hub")}
          className="grid size-10 shrink-0 place-items-center rounded-xl active:bg-pp-raise"
          aria-label="wpSketch home"
        >
          <Logo className="size-6" />
        </button>
        <p className="min-w-0 flex-1 truncate px-1 font-display text-base font-semibold">
          {editing && docName ? docName : "wpSketch"}
        </p>
        {editing && (
          <>
            <BarBtn label="Undo" disabled={historyIndex <= 0} onClick={() => void undo()}>
              <Icon name="undo" size={20} />
            </BarBtn>
            <BarBtn label="Redo" disabled={historyIndex >= historyLen - 1} onClick={() => void redo()}>
              <Icon name="redo" size={20} />
            </BarBtn>
          </>
        )}
        <BarBtn label="Menu" onClick={() => setMenuOpen(true)}>
          <Icon name="menu" size={22} />
        </BarBtn>
      </div>
      <MobileMenuSheet open={menuOpen} onOpenChange={setMenuOpen} />
    </header>
  );
}

function BarBtn({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className="grid size-10 shrink-0 place-items-center rounded-xl active:bg-pp-raise disabled:opacity-35"
    >
      {children}
    </button>
  );
}

function MobileMenuSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const menus = useEditorMenus();
  const activeDocument = useEditorStore((s) => s.activeDocument);
  const { user, label, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [expanded, setExpanded] = useState<string | null>(null);

  const run = (action?: () => void, keepOpen?: boolean) => {
    if (!action) return;
    if (!keepOpen) onOpenChange(false);
    action();
  };

  const renderEntries = (groupKey: string, entries: MenuEntry[], depth = 0): React.ReactNode =>
    entries.map((entry, idx) => {
      if (entry.type === "separator") {
        return <div key={`${groupKey}-sep-${idx}`} className="h-px bg-line" />;
      }
      const rowId = `${groupKey}:${depth}:${entry.label}`;
      const hasSub = !!entry.children?.length;
      const isExp = expanded === rowId;
      return (
        <div key={rowId}>
          <button
            type="button"
            disabled={entry.disabled}
            onClick={() => {
              if (hasSub) {
                setExpanded(isExp ? null : rowId);
                return;
              }
              run(entry.action, entry.keepOpen);
            }}
            className={`flex h-11 w-full items-center gap-2 border-b border-line pr-4 text-left text-sm last:border-b-0 active:bg-pp-raise disabled:opacity-40 ${
              depth > 0 ? "bg-elev/60 pl-8" : "pl-4"
            } ${entry.danger ? "text-danger" : "text-body"}`}
          >
            <span className="w-4 shrink-0 text-xs font-bold text-brand-500">
              {entry.checked ? "✓" : ""}
            </span>
            <span className="flex-1 truncate">{entry.label}</span>
            {hasSub ? (
              <span className="text-xs text-muted">{isExp ? "▾" : "▸"}</span>
            ) : entry.shortcut ? (
              <span className="text-2xs text-muted">{entry.shortcut}</span>
            ) : null}
          </button>
          {hasSub && isExp && entry.children && renderEntries(rowId, entry.children, depth + 1)}
        </div>
      );
    });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="md">
        <DialogHeader>
          <DialogTitle>Menu</DialogTitle>
          <DialogDescription>{user ? `Signed in as ${label}` : "Sign in to save projects to the cloud."}</DialogDescription>
        </DialogHeader>
        <DialogBody className="pb-[max(1rem,env(safe-area-inset-bottom))]">
          <div className="mb-4 grid grid-cols-2 gap-2">
            {user ? (
              <SheetTile icon="cloud" label="Sign out" onClick={() => run(() => void logout())} />
            ) : (
              <SheetTile icon="cloud" label="Sign in" accent onClick={() => run(() => void signInKeepingWork(activeDocument()))} />
            )}
            <SheetTile icon={theme === "dark" ? "sun" : "moon"} label={theme === "dark" ? "Light theme" : "Dark theme"} onClick={toggleTheme} />
          </div>
          {menus.map((menu) => (
            <section key={menu.key} className="mb-4">
              <h3 className="mb-1.5 px-1 text-2xs font-semibold tracking-widest text-muted uppercase">{menu.key}</h3>
              <div className="overflow-hidden rounded-2xl border border-line bg-surface">
                {renderEntries(menu.key, menu.items)}
              </div>
            </section>
          ))}
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}

function SheetTile({ icon, label, onClick, accent }: { icon: IconName; label: string; onClick: () => void; accent?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex h-12 items-center justify-center gap-2 rounded-2xl border text-sm font-semibold ${
        accent ? "border-brand-600 bg-brand-600 text-white" : "border-line bg-surface text-body active:bg-pp-raise"
      }`}
    >
      <Icon name={icon} size={18} />
      {label}
    </button>
  );
}

type SheetTab = "layers" | "history" | "adjust" | "style" | "brush" | "text" | "swatches" | "info";

const SHEET_TABS: { id: SheetTab; label: string; icon: IconName }[] = [
  { id: "layers", label: "Layers", icon: "duplicate" },
  { id: "adjust", label: "Adjust", icon: "sliders" },
  { id: "style", label: "Style", icon: "fx" },
  { id: "brush", label: "Brush", icon: "brush" },
  { id: "text", label: "Text", icon: "character" },
  { id: "swatches", label: "Colors", icon: "swatches" },
  { id: "history", label: "History", icon: "history" },
  { id: "info", label: "Info", icon: "info" },
];

/** Phone bottom dock: tool settings strip, tool row, colors + panels button. */
export function MobileToolDock() {
  const tool = useEditorStore((s) => s.tool);
  const setTool = useEditorStore((s) => s.setTool);
  const foreground = useEditorStore((s) => s.foreground);
  const background = useEditorStore((s) => s.background);
  const swapColors = useEditorStore((s) => s.swapColors);
  const layerCount = useEditorStore((s) => s.documents.find((d) => d.id === s.activeDocumentId)?.layers.length ?? 0);
  const [sheet, setSheet] = useState<SheetTab | null>(null);

  return (
    <div className="shrink-0 border-t border-line bg-pp-app pb-[env(safe-area-inset-bottom)] text-pp-text">
      <OptionsBar />
      <div className="flex h-15 items-center">
        <div className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto px-2 scrollbar-none">
          {TOOLS.map((t) => {
            const active = tool === t.id;
            return (
              <button
                key={t.id}
                type="button"
                aria-label={t.label}
                aria-pressed={active}
                onClick={() => setTool(t.id)}
                className={`grid size-11 shrink-0 place-items-center rounded-xl ${
                  active ? "bg-brand-600 text-white shadow-md shadow-brand/30" : "active:bg-pp-raise"
                }`}
              >
                <Icon name={t.icon} size={22} />
              </button>
            );
          })}
        </div>
        <div className="flex shrink-0 items-center gap-1 border-l border-line px-2">
          <button
            type="button"
            onClick={swapColors}
            aria-label="Swap colors"
            className="relative size-10 shrink-0"
          >
            <span className="absolute right-1 bottom-1 size-5.5 rounded-md border border-line" style={{ background }} />
            <span className="absolute top-1 left-1 size-5.5 rounded-md border border-line shadow" style={{ background: foreground }} />
          </button>
          <button
            type="button"
            onClick={() => setSheet("layers")}
            aria-label="Layers and panels"
            className="relative grid size-11 shrink-0 place-items-center rounded-xl bg-pp-raise active:bg-pp-sel"
          >
            <Icon name="duplicate" size={22} />
            <span className="absolute -top-0.5 -right-0.5 grid min-w-4.5 place-items-center rounded-full bg-brand-600 px-1 text-2xs leading-4.5 font-semibold text-white">
              {layerCount}
            </span>
          </button>
        </div>
      </div>
      <MobilePanelsSheet tab={sheet} onTab={setSheet} />
    </div>
  );
}

function MobilePanelsSheet({ tab, onTab }: { tab: SheetTab | null; onTab: (t: SheetTab | null) => void }) {
  return (
    <Dialog open={tab !== null} onOpenChange={(o) => !o && onTab(null)}>
      <DialogContent size="md" aria-describedby={undefined}>
        <DialogHeader className="pb-2">
          <DialogTitle>{SHEET_TABS.find((t) => t.id === tab)?.label ?? "Panels"}</DialogTitle>
        </DialogHeader>
        <div className="flex shrink-0 gap-1.5 overflow-x-auto px-4 pb-3 scrollbar-none">
          {SHEET_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => onTab(t.id)}
              className={`flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3 text-sm font-medium ${
                tab === t.id ? "border-brand-600 bg-brand-600 text-white" : "border-line bg-surface text-body"
              }`}
            >
              <Icon name={t.icon} size={16} />
              {t.label}
            </button>
          ))}
        </div>
        {tab === "layers" ? (
          <div className="flex h-[55dvh] flex-col border-t border-line bg-pp-app px-1 pb-[env(safe-area-inset-bottom)] text-[14px] text-pp-text">
            <LayersPanel touch onFx={() => onTab("style")} onAdjust={() => onTab("adjust")} />
          </div>
        ) : (
          <DialogBody className="min-h-[40dvh] border-t border-line pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-[14px] text-pp-text">
            {tab === "history" && <HistoryList />}
            {tab === "adjust" && <AdjustPanel />}
            {tab === "style" && <StylePanel />}
            {tab === "brush" && <BrushPanel />}
            {tab === "text" && <CharacterPanel />}
            {tab === "swatches" && <SwatchGrid />}
            {tab === "info" && <InfoPanel />}
          </DialogBody>
        )}
      </DialogContent>
    </Dialog>
  );
}
