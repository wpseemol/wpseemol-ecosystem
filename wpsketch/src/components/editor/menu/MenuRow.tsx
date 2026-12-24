"use client";

import type { MenuItem } from "./types";

export function MenuRow({
  item,
  highlighted,
  onSelect,
  onHover,
}: {
  item: MenuItem;
  highlighted: boolean;
  onSelect: () => void;
  onHover: () => void;
}) {
  const hasSub = !!item.children;
  return (
    <button
      type="button"
      role="menuitem"
      aria-haspopup={hasSub ? "menu" : undefined}
      aria-expanded={hasSub ? highlighted : undefined}
      disabled={item.disabled}
      onMouseEnter={onHover}
      onClick={onSelect}
      className={`group flex h-7.75 w-full items-center pr-3 pl-1.5 text-left whitespace-nowrap transition-colors disabled:pointer-events-none disabled:opacity-40 ${
        highlighted
          ? "bg-brand-600 text-white"
          : item.danger
            ? "text-danger hover:bg-danger hover:text-white"
            : "text-body hover:bg-brand-600 hover:text-white"
      }`}
    >
      <span aria-hidden className="grid w-6 shrink-0 place-items-center text-xs font-bold">
        {item.checked ? "✓" : ""}
      </span>
      <span className="flex-1 pr-6">{item.label}</span>
      {hasSub ? (
        <span aria-hidden className="text-base leading-none opacity-80">
          ›
        </span>
      ) : item.shortcut ? (
        <span className={`text-xs ${highlighted ? "text-white/85" : "text-muted group-hover:text-white/85"}`}>
          {item.shortcut}
        </span>
      ) : null}
    </button>
  );
}
