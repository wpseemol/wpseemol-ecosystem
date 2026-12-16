"use client";

import { useEffect, useRef, useState } from "react";
import { wpseemolSiteUrl } from "@/lib/site";
import { ThemeToggle } from "./theme-toggle";

export function SiteHeader() {
  const [hidden, setHidden] = useState(false);
  const lastY = useRef(0);
  const ticking = useRef(false);
  const siteHref = wpseemolSiteUrl();

  useEffect(() => {
    lastY.current = window.scrollY;

    const onScroll = () => {
      if (ticking.current) return;
      ticking.current = true;

      window.requestAnimationFrame(() => {
        const y = Math.max(0, window.scrollY);
        const delta = y - lastY.current;

        if (y < 24) {
          setHidden(false);
        } else if (delta > 8) {
          setHidden(true);
        } else if (delta < -8) {
          setHidden(false);
        }

        lastY.current = y;
        ticking.current = false;
      });
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <>
      <div
        aria-hidden
        className="shrink-0 h-14 pt-[env(safe-area-inset-top)] sm:h-16"
      />

      <header
        className={`fixed inset-x-0 top-0 z-[1100] border-b border-line bg-ink pt-[env(safe-area-inset-top)] transition-transform duration-300 ease-[var(--ease-fluid)] will-change-transform ${
          hidden
            ? "-translate-y-full pointer-events-none"
            : "translate-y-0 pointer-events-auto"
        }`}
      >
        <div className="shell flex h-14 items-center justify-between gap-3 px-3 sm:h-16 sm:px-6 xl:px-10">
          <div className="min-w-0">
            <p className="font-mono text-2xs uppercase tracking-[0.16em] text-muted">
              wpSeemol
            </p>
            <h1 className="truncate font-display text-base leading-none text-body sm:text-xl">
              Locate
            </h1>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <a
              href={siteHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-10 items-center rounded-xl border border-line bg-elev px-2.5 font-mono text-2xs uppercase tracking-[0.12em] text-muted transition-colors hover:text-brand-ink sm:px-3"
            >
              Site
            </a>
            <ThemeToggle />
          </div>
        </div>
      </header>
    </>
  );
}
