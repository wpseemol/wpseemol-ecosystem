"use client";

import { useMemo, useState } from "react";
import { useEditorStore } from "@/store/useEditorStore";
import { Icon } from "../icons";
import { applyToolPick } from "../ToolFlyout";
import { ALL_TOOL_PICKS } from "@/lib/tool-groups";
import { flattenMenus, type EditorMenu, type MenuCommand } from "../menu";

/** Search box in the menu bar: finds any menu command or tool. */
export function CommandSearch({ menus, open, onOpen, onClose }: { menus: EditorMenu[]; open: boolean; onOpen: () => void; onClose: () => void }) {
  const [query, setQuery] = useState("");

  const hits = useMemo<MenuCommand[]>(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const tools: MenuCommand[] = ALL_TOOL_PICKS.filter((t) => t.label.toLowerCase().includes(q)).map((t) => ({
      id: `tool:${t.id}`,
      path: "Tool",
      label: t.label,
      run: () => {
        useEditorStore.getState().ensureEditorOpen();
        applyToolPick(t);
      },
    }));
    const cmds = flattenMenus(menus).filter((c) => `${c.path} ${c.label}`.toLowerCase().includes(q));
    return [...tools, ...cmds].slice(0, 10);
  }, [query, menus]);

  return (
    <div className="relative ml-1.5">
      {open ? (
        <input
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && hits[0]) {
              hits[0].run();
              setQuery("");
              onClose();
            }
          }}
          placeholder="Search menus & tools…"
          maxLength={60}
          className="pp-field w-46"
        />
      ) : (
        <button
          type="button"
          className="grid h-6.5 w-6.5 place-items-center hover:bg-pp-raise"
          onClick={() => {
            setQuery("");
            onOpen();
          }}
          aria-label="Search commands"
          title="Search commands"
        >
          <Icon name="search" size={17} strokeWidth={1.8} />
        </button>
      )}
      {open && query.trim() && (
        <div role="menu" className="absolute top-full left-0 z-50 mt-1 min-w-68 border border-line bg-elev py-1 text-body shadow-2xl">
          {hits.length === 0 ? (
            <p className="px-3.5 py-2 text-xs text-muted">No matching commands</p>
          ) : (
            hits.map((hit) => (
              <button
                key={hit.id}
                type="button"
                role="menuitem"
                onClick={() => {
                  hit.run();
                  setQuery("");
                  onClose();
                }}
                className="flex h-7.5 w-full items-center justify-between gap-3 px-3 text-left text-[13px] text-body hover:bg-brand-600 hover:text-white"
              >
                <span className="truncate">
                  <span className="opacity-65">{hit.path} › </span>
                  {hit.label}
                </span>
                {hit.shortcut && <span className="shrink-0 text-xs opacity-70">{hit.shortcut}</span>}
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}
