"use client";

import { useState } from "react";

type Props = {
  value: string;
  label?: string;
  className?: string;
};

export function CopyButton({ value, label = "Copy", className = "" }: Props) {
  const [copied, setCopied] = useState(false);
  const disabled = !value.trim();

  async function handleCopy() {
    if (disabled) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1400);
    } catch {
      setCopied(false);
    }
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      disabled={disabled}
      className={`inline-flex h-11 min-w-[4.5rem] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-line bg-elev px-3 font-mono text-2xs uppercase tracking-[0.14em] text-muted transition-colors hover:border-brand-400 hover:text-brand-ink active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40 sm:h-9 sm:min-w-0 sm:rounded-lg sm:px-2.5 ${className}`}
    >
      {copied ? (
        <span className="text-signal">Copied</span>
      ) : (
        <span>{label}</span>
      )}
    </button>
  );
}
