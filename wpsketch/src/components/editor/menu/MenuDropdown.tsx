"use client";

import { useLayoutEffect, useRef, useState } from "react";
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
  const ref = useRef<HTMLDivElement>(null);
  const [shift, setShift] = useState({ x: 0, y: 0, flip: false });

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const overRight = rect.right - window.innerWidth;
    const overBottom = rect.bottom - window.innerHeight;
    const flip = nested && overRight > 0;
    setShift({
      flip,
      x: !nested && overRight > 0 ? -Math.min(overRight + 4, rect.left) : 0,
      y: nested && overBottom > 0 ? -Math.min(overBottom + 4, Math.max(0, rect.top - 4)) : 0,
    });
  }, [nested]);

  const side = nested ? (shift.flip ? "top-0 right-full -mt-1" : "top-0 left-full -mt-1") : "top-full left-0";

  return (
    <div
      ref={ref}
      role="menu"
      style={shift.x || shift.y ? { transform: `translate(${shift.x}px, ${shift.y}px)` } : undefined}
      className={`absolute z-50 min-w-52 border border-line bg-elev py-1 text-[13px] text-body shadow-2xl ${side}`}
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
