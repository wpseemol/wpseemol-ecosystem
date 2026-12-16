"use client";

import { useEffect, useState } from "react";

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
 * Personal branding unit styled like a Google ad — randomly fills / vacates.
 */
export function BrandAdSlot({ format = "box", className = "" }: Props) {
  const list = creatives();
  const [creative, setCreative] = useState<Creative>(list[0]);
  const [filled, setFilled] = useState(true);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setCreative(list[randInt(0, list.length - 1)]);
    setFilled(Math.random() > 0.25);
    setReady(true);

    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    if (reduced) return;

    let timer = 0;
    const schedule = () => {
      timer = window.setTimeout(() => {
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
  }, []);

  const size =
    format === "sky"
      ? "min-h-[280px] w-full max-w-[160px]"
      : format === "banner"
        ? "min-h-[90px] w-full"
        : "min-h-[200px] w-full max-w-[300px]";

  return (
    <aside
      className={`brand-ad relative overflow-hidden rounded-lg border border-line bg-elev/80 ${size} ${className}`}
      aria-label="Sponsored personal brand"
    >
      <div
        className={`absolute inset-0 flex flex-col p-3 transition-opacity duration-500 ${
          ready && filled ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      >
        <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted">
          {creative.label}
        </p>
        <p className="mt-2 font-display text-sm font-semibold leading-snug text-body">
          {creative.headline}
        </p>
        <p className="mt-1.5 flex-1 text-xs leading-relaxed text-muted">
          {creative.body}
        </p>
        <a
          href={creative.href}
          target="_blank"
          rel="noopener noreferrer sponsored"
          className="mt-3 inline-flex w-fit items-center rounded-md border border-line bg-surface px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-brand-ink transition-colors hover:border-brand-400"
        >
          {creative.cta} →
        </a>
      </div>

      {/* Empty fill state — like an unfilled ad slot */}
      <div
        className={`absolute inset-0 grid place-items-center p-3 transition-opacity duration-500 ${
          ready && !filled ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
        aria-hidden={filled}
      >
        <div className="text-center">
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted/70">
            Ad space
          </p>
          <p className="mt-1 text-[11px] text-muted/50">No fill</p>
        </div>
      </div>
    </aside>
  );
}
