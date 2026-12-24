"use client";

import { useState } from "react";
import { MenuRow } from "./MenuRow";
import type { MenuEntry } from "./types";

/** Photopea-style dropdown: check column, label, shortcut / ›, dividers, hover submenus. */
export function MenuDropdown({
  entries,
  onDone,
  nested = false,
}: {
  entries: MenuEntry[];
  onDone: () => void;
  nested?: boolean;
}) {
  const [openIdx, setOpenIdx] = useState<number | null>(null);

  return (
    <div
      role="menu"
      className={`absolute z-50 min-w-52 border border-line bg-elev py-1 text-[13px] text-body shadow-2xl ${
        nested ? "top-0 left-full -mt-1" : "top-full left-0"
      }`}
    >
      {entries.map((entry, idx) => {
        if (entry.type === "separator") {
          return <div key={`sep-${idx}`} role="separator" className="my-1 h-px bg-line" />;
        }
        const hasSub = !!entry.children?.length;
        const open = openIdx === idx && hasSub && !entry.disabled;
        return (
          <div key={`${entry.label}-${idx}`} className="relative">
            <MenuRow
              item={entry}
              highlighted={open}
              onHover={() => setOpenIdx(idx)}
              onSelect={() => {
                if (hasSub) return setOpenIdx(open ? null : idx);
                if (!entry.action) return;
                entry.action();
                onDone();
              }}
            />
            {open && <MenuDropdown entries={entry.children!} onDone={onDone} nested />}
          </div>
        );
      })}
    </div>
  );
}
