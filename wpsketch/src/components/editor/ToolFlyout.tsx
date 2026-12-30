"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useEditorStore } from "@/store/useEditorStore";
import { pickMatches, TOOL_GROUPS, type ToolGroup, type ToolPick } from "@/lib/tool-groups";
import { readToolPrefs, rememberGroupPick } from "@/lib/tool-prefs";
import { Icon } from "./icons";

const LONG_PRESS_MS = 420;
const MOVE_CANCEL_PX = 10;

export function applyToolPick(pick: ToolPick) {
  const s = useEditorStore.getState();
  s.setTool(pick.tool);
  if (pick.marqueeMode) s.setMarqueeMode(pick.marqueeMode);
  if (pick.lassoMode) s.setLassoMode(pick.lassoMode);
  if (pick.shapeType) s.setToolOptions({ shapeType: pick.shapeType });
  const group = TOOL_GROUPS.find((g) => g.picks.some((p) => p.id === pick.id));
  if (group) rememberGroupPick(group.id, pick.id);
}

export function currentPick(group: ToolGroup): ToolPick {
  const s = useEditorStore.getState();
  const live = group.picks.find((p) => pickMatches(p, s.tool, s.marqueeMode, s.lassoMode, s.toolOptions.shapeType));
  if (live) return live;
  const remembered = readToolPrefs().picks[group.id];
  return group.picks.find((p) => p.id === remembered) ?? group.picks[0];
}

export function ToolSlotButton({
  group,
  compact,
}: {
  group: ToolGroup;
  compact?: boolean;
}) {
  const tool = useEditorStore((s) => s.tool);
  const marqueeMode = useEditorStore((s) => s.marqueeMode);
  const lassoMode = useEditorStore((s) => s.lassoMode);
  const shapeType = useEditorStore((s) => s.toolOptions.shapeType);
  const live = group.picks.find((p) => pickMatches(p, tool, marqueeMode, lassoMode, shapeType));
  const pick = live ?? currentPick(group);
  const active = group.picks.some((p) => p.tool === tool);
  const grouped = group.picks.length > 1;
  const btnRef = useRef<HTMLButtonElement>(null);
  const press = useRef<{ timer: number; opened: boolean; x: number; y: number } | null>(null);
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null);

  const openMenu = () => {
    const r = btnRef.current?.getBoundingClientRect();
    if (!r) return;
    const mobile = window.matchMedia("(max-width: 767px)").matches;
    setMenu(mobile ? { x: r.left, y: r.top - 8 } : { x: r.right + 2, y: r.top });
  };

  useEffect(() => {
    if (!menu) return;
    const close = (e: Event) => {
      if ((e.target as HTMLElement | null)?.closest("[data-tool-flyout]")) return;
      setMenu(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenu(null);
    };
    window.addEventListener("pointerdown", close);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", close);
      window.removeEventListener("keydown", onKey);
    };
  }, [menu]);

  const clearPress = () => {
    if (press.current) window.clearTimeout(press.current.timer);
    press.current = null;
  };

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        title={`${pick.label} (${pick.key})${grouped ? " — right-click or hold for more" : ""}`}
        aria-label={pick.label}
        aria-pressed={active}
        aria-haspopup={grouped ? "menu" : undefined}
        onClick={() => {
          if (press.current?.opened) {
            press.current = null;
            return;
          }
          applyToolPick(active ? pick : currentPick(group));
        }}
        onContextMenu={(e) => {
          if (!grouped) return;
          e.preventDefault();
          applyToolPick(active ? pick : currentPick(group));
          openMenu();
        }}
        onPointerDown={(e) => {
          if (!grouped || e.pointerType === "mouse") return;
          clearPress();
          const x = e.clientX;
          const y = e.clientY;
          const timer = window.setTimeout(() => {
            if (!press.current) return;
            press.current.opened = true;
            applyToolPick(active ? pick : currentPick(group));
            openMenu();
          }, LONG_PRESS_MS);
          press.current = { timer, opened: false, x, y };
        }}
        onPointerMove={(e) => {
          if (!press.current || press.current.opened) return;
          const dx = e.clientX - press.current.x;
          const dy = e.clientY - press.current.y;
          if (dx * dx + dy * dy > MOVE_CANCEL_PX * MOVE_CANCEL_PX) clearPress();
        }}
        onPointerUp={() => {
          if (press.current && !press.current.opened) window.clearTimeout(press.current.timer);
        }}
        onPointerCancel={clearPress}
        onPointerLeave={() => {
          if (press.current && !press.current.opened) clearPress();
        }}
        className={
          compact
            ? `relative grid size-11 shrink-0 touch-pan-x place-items-center rounded-xl select-none ${
                active ? "bg-brand-600 text-white shadow-md shadow-brand/30" : "active:bg-pp-raise"
              }`
            : `relative mb-0.5 grid h-7.25 shrink-0 touch-none place-items-center select-none ${
                active ? "ml-0 w-8.75 bg-brand-600 text-white" : "ml-0.75 w-8 text-pp-text hover:bg-pp-raise"
              }`
        }
      >
        <Icon name={pick.icon} size={compact ? 22 : 20} />
        {grouped && (
          <span
            aria-hidden
            className={`pointer-events-none absolute right-0.5 bottom-0.5 size-0 border-y-[3px] border-y-transparent border-l-4 ${
              active ? "border-l-white" : "border-l-current"
            }`}
          />
        )}
      </button>
      {menu && grouped && typeof document !== "undefined"
        ? createPortal(
            <ToolFlyoutMenu
              group={group}
              x={menu.x}
              y={menu.y}
              above={window.matchMedia("(max-width: 767px)").matches}
              onPick={(next) => {
                applyToolPick(next);
                setMenu(null);
              }}
            />,
            document.body,
          )
        : null}
    </>
  );
}

function ToolFlyoutMenu({
  group,
  x,
  y,
  above,
  onPick,
}: {
  group: ToolGroup;
  x: number;
  y: number;
  above: boolean;
  onPick: (pick: ToolPick) => void;
}) {
  const tool = useEditorStore((s) => s.tool);
  const marqueeMode = useEditorStore((s) => s.marqueeMode);
  const lassoMode = useEditorStore((s) => s.lassoMode);
  const shapeType = useEditorStore((s) => s.toolOptions.shapeType);
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ x, y });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    let nx = x;
    let ny = above ? y - r.height : y;
    if (nx + r.width > window.innerWidth - 8) nx = window.innerWidth - r.width - 8;
    if (ny + r.height > window.innerHeight - 8) ny = window.innerHeight - r.height - 8;
    if (nx < 8) nx = 8;
    if (ny < 8) ny = 8;
    setPos({ x: nx, y: ny });
  }, [x, y, above]);

  return (
    <div
      ref={ref}
      data-tool-flyout
      role="menu"
      className="fixed z-1300 min-w-48 touch-none border border-line bg-elev py-1 text-[13px] text-body shadow-2xl"
      style={{ left: pos.x, top: pos.y }}
    >
      {group.picks.map((item) => {
        const on = pickMatches(item, tool, marqueeMode, lassoMode, shapeType);
        return (
          <button
            key={item.id}
            type="button"
            role="menuitem"
            onClick={() => onPick(item)}
            className={`flex h-10 w-full items-center gap-2 px-2 text-left ${
              on ? "bg-brand-600 text-white" : "hover:bg-pp-raise"
            }`}
          >
            <Icon name={item.icon} size={16} />
            <span className="min-w-0 flex-1 truncate">{item.label}</span>
            <span className={on ? "text-white/80" : "text-pp-dim"}>{item.key}</span>
          </button>
        );
      })}
    </div>
  );
}
