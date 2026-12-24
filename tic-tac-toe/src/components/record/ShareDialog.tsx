"use client";

import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { shareUrl } from "@/lib/record";
import { cn } from "@/lib/utils";

const btn =
  "inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-line bg-surface px-4 text-sm font-semibold text-body transition-colors hover:border-brand-500/60 hover:bg-brand-500/10";

/**
 * Share a published card: copy link, native share sheet, or social intents.
 * `shareId` null = still publishing (shows a spinner state).
 */
export function ShareDialog({
  open,
  onOpenChange,
  shareId,
  text,
  error,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  shareId: string | null;
  /** One-line message that goes with the link */
  text: string;
  error?: string | null;
  /** Card preview */
  children?: ReactNode;
}) {
  const [copied, setCopied] = useState(false);
  const canNative = useSyncExternalStore(
    () => () => {},
    () => typeof navigator !== "undefined" && typeof navigator.share === "function",
    () => false,
  );
  const url = shareId ? shareUrl(shareId) : "";

  useEffect(() => {
    if (!copied) return;
    const t = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(t);
  }, [copied]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  async function native() {
    try {
      await navigator.share({ title: "Tic-Tac-Toe", text, url });
    } catch {
      /* cancelled */
    }
  }

  const enc = encodeURIComponent;
  const intents = url
    ? [
        { label: "X", href: `https://twitter.com/intent/tweet?text=${enc(text)}&url=${enc(url)}` },
        { label: "Facebook", href: `https://www.facebook.com/sharer/sharer.php?u=${enc(url)}` },
        { label: "WhatsApp", href: `https://wa.me/?text=${enc(`${text} ${url}`)}` },
        { label: "LinkedIn", href: `https://www.linkedin.com/sharing/share-offsite/?url=${enc(url)}` },
      ]
    : [];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="lg">
        <DialogHeader>
          <DialogTitle>Share your result</DialogTitle>
          <DialogDescription>
            Anyone with the link sees this card. You can remove it any time from Account → Record.
          </DialogDescription>
        </DialogHeader>
        <DialogBody>
          {children}
          {error ? (
            <p role="alert" className="mt-4 rounded-xl border border-danger/40 bg-danger/10 px-3 py-2 text-sm text-danger">
              {error}
            </p>
          ) : null}
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-line bg-surface p-1.5 pl-3">
            <span className="min-w-0 flex-1 truncate font-mono text-xs text-body">
              {url || (error ? "—" : "Creating your link…")}
            </span>
            <button
              type="button"
              onClick={() => void copy()}
              disabled={!url}
              className={cn(
                "h-9 shrink-0 rounded-lg px-3 text-sm font-semibold text-white transition-colors disabled:opacity-50",
                copied ? "bg-signal" : "bg-brand-500 hover:bg-brand-600",
              )}
            >
              {copied ? "Copied" : "Copy link"}
            </button>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {intents.map((i) => (
              <a key={i.label} href={i.href} target="_blank" rel="noopener noreferrer" className={btn}>
                {i.label}
              </a>
            ))}
          </div>
          <p className="mt-4 rounded-xl border border-dashed border-line px-3 py-2.5 text-xs text-body">
            Coming soon: post this card straight to wpseemol Social.
          </p>
        </DialogBody>
        <DialogFooter>
          {canNative && url ? (
            <button type="button" onClick={() => void native()} className={cn(btn, "border-transparent bg-brand-500 text-white hover:bg-brand-600")}>
              Share…
            </button>
          ) : null}
          <button type="button" onClick={() => onOpenChange(false)} className={btn}>
            Done
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
