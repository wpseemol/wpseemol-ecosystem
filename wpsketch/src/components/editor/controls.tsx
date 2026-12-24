"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Icon, type IconName } from "./icons";

/** Number field + ▾ that drops a slider (Photopea "range drop input"). */
export function RangeDrop({
  label,
  value,
  min,
  max,
  unit = "",
  onChange,
  onCommit,
  width = "w-11",
}: {
  label?: string;
  value: number;
  min: number;
  max: number;
  unit?: string;
  onChange: (v: number) => void;
  onCommit?: (v: number) => void;
  width?: string;
}) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);

  const clamp = (v: number) => Math.min(max, Math.max(min, Math.round(v)));

  return (
    <span ref={wrap} className="relative flex items-center gap-1 whitespace-nowrap">
      {label && <span>{label}:</span>}
      <span className="flex items-center">
        <input
          type="number"
          inputMode="numeric"
          min={min}
          max={max}
          value={value}
          aria-label={label}
          onChange={(e) => onChange(clamp(+e.target.value || 0))}
          onBlur={() => onCommit?.(value)}
          className={`pp-field ${width} appearance-none text-right [&::-webkit-inner-spin-button]:appearance-none`}
        />
        {unit && <span className="ml-0.5 text-pp-dim">{unit}</span>}
        <button
          type="button"
          aria-label={`${label ?? "Value"} slider`}
          onClick={() => setOpen((o) => !o)}
          className="grid h-6.5 w-3.5 place-items-center text-pp-text hover:text-brand-400"
        >
          <Icon name="chevronDown" size={11} strokeWidth={2.2} />
        </button>
      </span>
      {open && (
        <span className="absolute top-full left-0 z-50 mt-1 flex items-center border border-pp-deep bg-pp-app px-2 py-2 shadow-lg">
          <input
            type="range"
            min={min}
            max={max}
            value={value}
            autoFocus
            onChange={(e) => onChange(clamp(+e.target.value))}
            onPointerUp={() => onCommit?.(value)}
            className="w-36 accent-(--brand-500)"
          />
        </span>
      )}
    </span>
  );
}

export function IconBtn({
  icon,
  title,
  onClick,
  active,
  size = 20,
  className = "h-6.25 w-6",
  disabled,
}: {
  icon: IconName;
  title: string;
  onClick: () => void;
  active?: boolean;
  size?: number;
  className?: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
      className={`grid shrink-0 place-items-center disabled:opacity-40 ${className} ${
        active ? "bg-brand-600 text-white" : "text-pp-text hover:bg-pp-raise"
      }`}
    >
      <Icon name={icon} size={size} />
    </button>
  );
}

export function Check({
  checked,
  onChange,
  children,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  children: ReactNode;
}) {
  return (
    <label className="flex cursor-pointer items-center gap-1 whitespace-nowrap select-none">
      <input
        type="checkbox"
        className="pp-check"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
      {children}
    </label>
  );
}

export function Sep() {
  return <span className="mx-1 h-5 w-px shrink-0 bg-pp-deep" aria-hidden />;
}
