"use client";

import { useEffect, useState } from "react";
import { useAdsDismissed } from "@/lib/ads-dismiss";
import {
  brandCreatives,
  pickCreative,
  randomRotateMs,
  type BrandCreative,
} from "@/lib/brand-creatives";

type Props = {
  format?: "sky" | "banner" | "box";
  className?: string;
  /** When true, slot may hide itself at random (no empty “No fill” box). */
  allowEmpty?: boolean;
  /** Prefer a kind on first paint (still rotates across all creatives). */
  preferKind?: BrandCreative["kind"];
};

/**
 * Personal branding unit — random portfolio / package / tool creatives
 * with staggered rotate timing so adjacent slots feel like live inventory.
 */
export function BrandAdSlot({
  format = "box",
  className = "",
  allowEmpty = false,
  preferKind,
}: Props) {
  const { ready: dismissReady, dismissed, dismiss } = useAdsDismissed();
  const [creative, setCreative] = useState<BrandCreative | null>(null);
  const [filled, setFilled] = useState(true);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const list = brandCreatives();
    const preferred = preferKind
      ? list.filter((c) => c.kind === preferKind)
      : list;
    const first = pickCreative(preferred.length ? preferred : list);
    setCreative(first);
    setFilled(allowEmpty ? Math.random() > 0.28 : true);
    setReady(true);

    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    if (reduced) return;

    let timer = 0;
    let lastId = first.id;
    const schedule = () => {
      timer = window.setTimeout(() => {
        const nextList = brandCreatives();
        if (!allowEmpty) {
          const next = pickCreative(nextList, lastId);
          lastId = next.id;
          setCreative(next);
          setFilled(true);
          schedule();
          return;
        }
        setFilled((prev) => {
          if (prev) return false;
          const next = pickCreative(nextList, lastId);
          lastId = next.id;
          setCreative(next);
          return true;
        });
        schedule();
      }, randomRotateMs());
    };
    schedule();
    return () => window.clearTimeout(timer);
  }, [allowEmpty, preferKind]);

  if (!ready || !dismissReady || !filled || dismissed || !creative) return null;

  const size =
    format === "sky"
      ? "min-h-[220px] w-full max-w-[160px]"
      : format === "banner"
        ? "min-h-[72px] w-full"
        : "min-h-[180px] w-full max-w-[280px]";

  const isBanner = format === "banner";
  const accent =
    creative.kind === "package"
      ? "border-brand-400/50"
      : creative.kind === "tool"
        ? "border-signal/40"
        : creative.kind === "hire"
          ? "border-brand-500/45"
          : "border-line";

  return (
    <aside
      className={`brand-ad relative overflow-hidden rounded-lg border bg-elev/90 backdrop-blur-sm ${accent} ${size} ${className}`}
      aria-label="Sponsored personal brand"
    >
      <button
        type="button"
        onClick={dismiss}
        className="absolute top-1.5 right-1.5 z-10 grid h-6 w-6 place-items-center rounded-full border border-line bg-elev/95 text-muted shadow-sm hover:text-body"
        aria-label="Hide all ads for this session"
        title="Hide all ads"
      >
        <svg viewBox="0 0 24 24" className="h-3 w-3" fill="none" aria-hidden>
          <path
            d="M6 6l12 12M18 6L6 18"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      </button>
      <div
        className={
          isBanner
            ? "flex h-full items-center gap-3 p-2.5"
            : "flex h-full flex-col p-3"
        }
      >
        <div className={isBanner ? "min-w-0 flex-1" : "contents"}>
          <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted">
            {creative.label}
          </p>
          <p
            className={`font-display font-semibold leading-snug text-body ${
              isBanner ? "mt-0.5 truncate text-xs" : "mt-2 text-sm"
            }`}
          >
            {creative.headline}
          </p>
          {!isBanner ? (
            <p className="mt-1.5 flex-1 text-xs leading-relaxed text-muted">
              {creative.body}
            </p>
          ) : null}
        </div>
        <a
          href={creative.href}
          target="_blank"
          rel="noopener noreferrer sponsored"
          className={`inline-flex shrink-0 items-center rounded-md border border-line bg-surface px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-brand-ink transition-colors hover:border-brand-400 ${
            isBanner ? "" : "mt-3 w-fit"
          }`}
        >
          {creative.cta} →
        </a>
      </div>
    </aside>
  );
}
