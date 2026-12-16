"use client";

import { useEffect, useState } from "react";
import { useAdsDismissed } from "@/lib/ads-dismiss";

type Creative = {
  id: string;
  label: string;
  headline: string;
  body: string;
  cta: string;
  href: string;
};

type Props = {
  /** vertical skyscraper | horizontal banner */
  format?: "sky" | "banner" | "box";
  className?: string;
  /**
   * When true, slot may hide itself at random (no empty “No fill” box).
   * Default false — always show a creative.
   */
  allowEmpty?: boolean;
};

function portfolioBase() {
  return (
    process.env.NEXT_PUBLIC_WPSEEMOL_URL || "https://www.wpseemol.site"
  ).replace(/\/+$/, "");
}

function locateUrl() {
  return (
    process.env.NEXT_PUBLIC_LOCATE_URL || "https://locate.wpseemol.site"
  ).replace(/\/+$/, "");
}

function creatives(): Creative[] {
  const site = portfolioBase();
  return [
    {
      id: "hire",
      label: "Sponsored · wpSeemol",
      headline: "Full-stack developer for hire",
      body: "React, Next.js, Node — modern sites and APIs.",
      cta: "Hire me",
      href: `${site}/contact`,
    },
    {
      id: "locate",
      label: "Ad · wpSeemol tools",
      headline: "Locate — GPS & checkout address",
      body: "Free lat/lng and copy-ready address fields.",
      cta: "Open Locate",
      href: locateUrl(),
    },
    {
      id: "tools",
      label: "Sponsored · wpSeemol",
      headline: "Games & tools by Seemol",
      body: "Explore the portfolio suite in one place.",
      cta: "Explore tools",
      href: `${site}/tools`,
    },
    {
      id: "portfolio",
      label: "Ad · personal brand",
      headline: "Seemol Chakroborti — wpSeemol",
      body: "Portfolio, projects, and available for freelance.",
      cta: "Visit site",
      href: site,
    },
  ];
}

function randInt(min: number, max: number) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

/**
 * Personal branding unit — shows a real creative or nothing (never a blank slot).
 */
export function BrandAdSlot({
  format = "box",
  className = "",
  allowEmpty = false,
}: Props) {
  const { ready: dismissReady, dismissed, dismiss } = useAdsDismissed();
  const list = creatives();
  const [creative, setCreative] = useState<Creative>(list[0]);
  const [filled, setFilled] = useState(true);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setCreative(list[randInt(0, list.length - 1)]);
    setFilled(allowEmpty ? Math.random() > 0.35 : true);
    setReady(true);

    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    if (reduced) return;

    let timer = 0;
    const schedule = () => {
      timer = window.setTimeout(() => {
        if (!allowEmpty) {
          setCreative(list[randInt(0, list.length - 1)]);
          setFilled(true);
          schedule();
          return;
        }
        setFilled((prev) => {
          if (prev) return false;
          setCreative(list[randInt(0, list.length - 1)]);
          return true;
        });
        schedule();
      }, randInt(12000, 28000));
    };
    schedule();
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allowEmpty]);

  // Hide entirely when vacant or when any ad closer was used
  if (!ready || !dismissReady || !filled || dismissed) return null;

  const size =
    format === "sky"
      ? "min-h-[220px] w-full max-w-[160px]"
      : format === "banner"
        ? "min-h-[72px] w-full"
        : "min-h-[180px] w-full max-w-[280px]";

  const isBanner = format === "banner";

  return (
    <aside
      className={`brand-ad relative overflow-hidden rounded-lg border border-line bg-elev/90 backdrop-blur-sm ${size} ${className}`}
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
