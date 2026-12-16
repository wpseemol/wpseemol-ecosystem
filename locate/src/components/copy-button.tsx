"use client";

import { useState } from "react";
import { FlairButton } from "./flair-button";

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
    <FlairButton
      type="button"
      onClick={handleCopy}
      disabled={disabled}
      variant="ghost"
      className={`h-11 min-w-[4.5rem] shrink-0 px-3! py-0! font-mono text-2xs! uppercase tracking-[0.14em] sm:h-9 sm:min-w-0 sm:px-2.5! ${className}`}
    >
      {copied ? <span className="text-signal">Copied</span> : <span>{label}</span>}
    </FlairButton>
  );
}
