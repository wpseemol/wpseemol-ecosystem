"use client";

import { useEffect, useRef, useState } from "react";
import {
  brandCreatives,
  pickCreative,
  type BrandCreative,
} from "@/lib/brand-creatives";

type Props = {
  format?: "sky" | "banner" | "box" | "responsive";
  className?: string;
  /** Randomly unfill then refill — like live AdSense. No empty placeholder box. */
  allowEmpty?: boolean;
  preferKind?: BrandCreative["kind"];
};

const SLOT_CLOSE_MS = 90_000;

function displayHost(href: string) {
  try {
    return new URL(href).hostname.replace(/^www\./, "");
  } catch {
    return "wpseemol.site";
  }
}

function nextCycleMs(filled: boolean) {
  if (filled) return 14000 + Math.floor(Math.random() * 18000);
  return 4000 + Math.floor(Math.random() * 6000);
}

function sizeClass(format: Props["format"]) {
  // Real AdSense sizes — avoid ultra-narrow sky that breaks text ads
  if (format === "sky") return "w-[160px] min-h-[600px] max-w-[160px]";
  if (format === "banner") return "w-full min-h-[90px] max-w-[728px]";
  if (format === "responsive") return "w-full min-h-[100px] max-w-[336px]";
  return "w-full min-h-[250px] max-w-[300px]";
}

/**
 * Google-style text/display unit. Empty / closed → render nothing (no blank box).
 * Close affects only this slot.
 */
export function BrandAdSlot({
  format = "box",
  className = "",
  allowEmpty = true,
  preferKind,
}: Props) {
  const [creative, setCreative] = useState<BrandCreative | null>(null);
  const [filled, setFilled] = useState(false);
  const [ready, setReady] = useState(false);
  const [slotClosed, setSlotClosed] = useState(false);
  const closedTimer = useRef(0);
  const closedRef = useRef(false);

  useEffect(() => {
    const list = brandCreatives();
    const preferred = preferKind
      ? list.filter((c) => c.kind === preferKind)
      : list;
    const first = pickCreative(preferred.length ? preferred : list);
    setCreative(first);
    const startFilled = allowEmpty ? Math.random() > 0.25 : true;
    setFilled(startFilled);
    setReady(true);

    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    if (reduced) return;

    let timer = 0;
    let lastId = first.id;
    let isFilled = startFilled;

    const schedule = () => {
      timer = window.setTimeout(() => {
        if (closedRef.current) {
          schedule();
          return;
        }
        const nextList = brandCreatives();
        if (!allowEmpty) {
          const next = pickCreative(nextList, lastId);
          lastId = next.id;
          setCreative(next);
          setFilled(true);
          isFilled = true;
          schedule();
          return;
        }

        if (isFilled) {
          isFilled = false;
          setFilled(false);
        } else {
          const next = pickCreative(nextList, lastId);
          lastId = next.id;
          setCreative(next);
          isFilled = true;
          setFilled(true);
        }
        schedule();
      }, nextCycleMs(isFilled));
    };
    schedule();
    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(closedTimer.current);
    };
  }, [allowEmpty, preferKind]);

  function closeThisSlot() {
    closedRef.current = true;
    setSlotClosed(true);
    setFilled(false);
    window.clearTimeout(closedTimer.current);
    closedTimer.current = window.setTimeout(() => {
      closedTimer.current = 0;
      closedRef.current = false;
      setSlotClosed(false);
      const next = pickCreative(brandCreatives(), creative?.id);
      setCreative(next);
      setFilled(true);
    }, SLOT_CLOSE_MS);
  }

  // No blank “Ad” box — hide completely when empty or closed
  if (!ready || slotClosed || !filled || !creative) return null;

  const isBanner = format === "banner";
  const isSky = format === "sky";
  const host = displayHost(creative.href);
  const initial = host.charAt(0).toUpperCase() || "W";

  return (
    <aside
      className={`gads gads--${format} ${sizeClass(format)} ${className}`}
      aria-label="Advertisement"
    >
      <div className="gads__bar">
        <span className="gads__admark" aria-hidden>
          Ad
        </span>
        <span className="gads__sponsored">Sponsored</span>
        <button
          type="button"
          onClick={closeThisSlot}
          className="gads__x"
          aria-label="Close this ad"
          title="Close ad"
        >
          <svg viewBox="0 0 24 24" width="12" height="12" aria-hidden>
            <path
              d="M6 6l12 12M18 6L6 18"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
        </button>
      </div>

      <a
        href={creative.href}
        target="_blank"
        rel="noopener noreferrer sponsored"
        className={`gads__link ${isBanner ? "gads__link--row" : ""} ${isSky ? "gads__link--sky" : ""}`}
      >
        <div className="gads__icon" aria-hidden>
          {initial}
        </div>
        <div className="gads__copy">
          <div className="gads__title">{creative.headline}</div>
          <div className="gads__meta">
            <span className="gads__dot">Ad</span>
            <span className="gads__host">{host}</span>
          </div>
          {!isBanner ? (
            <div className="gads__desc">{creative.body}</div>
          ) : null}
          <div className="gads__url">https://{host}</div>
        </div>
      </a>
    </aside>
  );
}
