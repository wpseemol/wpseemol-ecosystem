"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { gsap } from "gsap";
import { useGSAP } from "@gsap/react";
import type { Tool } from "@/lib/tools";
import { toolHref } from "@/lib/tools";
import FlairButton from "@/components/FlairButton";
import { ArrowUpRightIcon } from "@/components/Icons";
import ToolHoverPreview, {
  ToolMobilePreview,
} from "@/components/ToolHoverPreview";

gsap.registerPlugin(useGSAP);

const CLOSE_DELAY_MS = 140;

export default function ToolsList({ tools }: { tools: Tool[] }) {
  const listRef = useRef<HTMLUListElement>(null);
  const rowRefs = useRef<Map<string, HTMLLIElement>>(new Map());
  const closeTimer = useRef<number | null>(null);

  const [activeSlug, setActiveSlug] = useState<string | null>(null);
  const [mobileSlug, setMobileSlug] = useState<string | null>(null);
  const [previewStyle, setPreviewStyle] = useState<CSSProperties>({
    position: "fixed",
    top: 120,
    right: 24,
  });
  const [coarse, setCoarse] = useState(false);

  const activeTool =
    tools.find((t) => t.slug === activeSlug) ?? null;
  const mobileTool =
    tools.find((t) => t.slug === mobileSlug) ?? null;

  useEffect(() => {
    const mq = window.matchMedia("(hover: none), (pointer: coarse)");
    const sync = () => setCoarse(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  const clearClose = () => {
    if (closeTimer.current !== null) {
      window.clearTimeout(closeTimer.current);
      closeTimer.current = null;
    }
  };

  const scheduleClose = () => {
    clearClose();
    closeTimer.current = window.setTimeout(() => {
      setActiveSlug(null);
      closeTimer.current = null;
    }, CLOSE_DELAY_MS);
  };

  const placePreview = useCallback((slug: string) => {
    const row = rowRefs.current.get(slug);
    if (!row) return;

    const rect = row.getBoundingClientRect();
    const cardW = Math.min(416, window.innerWidth - 32);
    const cardH = cardW * (10 / 16) + 48;
    const gap = 20;

    let left = rect.right + gap;
    let top = rect.top + rect.height / 2 - cardH / 2;

    // Prefer right of row; flip left if overflowing
    if (left + cardW > window.innerWidth - 16) {
      left = rect.left - cardW - gap;
    }
    if (left < 16) {
      left = Math.max(16, (window.innerWidth - cardW) / 2);
      top = rect.bottom + 12;
    }

    top = Math.max(72, Math.min(top, window.innerHeight - cardH - 16));

    setPreviewStyle({
      position: "fixed",
      top,
      left,
      width: cardW,
    });
  }, []);

  const openTool = useCallback(
    (slug: string) => {
      if (coarse) return;
      clearClose();
      setActiveSlug(slug);
      placePreview(slug);
    },
    [coarse, placePreview],
  );

  useEffect(() => {
    if (!activeSlug || coarse) return;
    const onScroll = () => placePreview(activeSlug);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [activeSlug, coarse, placePreview]);

  useEffect(() => () => clearClose(), []);

  useGSAP(
    () => {
      const root = listRef.current;
      if (!root) return;
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

      const rows = root.querySelectorAll("[data-tool-row]");
      gsap.fromTo(
        rows,
        { autoAlpha: 0, y: 18 },
        {
          autoAlpha: 1,
          y: 0,
          duration: 0.55,
          stagger: 0.06,
          ease: "power3.out",
          clearProps: "transform",
        },
      );
    },
    { scope: listRef, dependencies: [tools.length] },
  );

  return (
    <>
      <ul
        ref={listRef}
        className="relative divide-y divide-line border-y border-line"
      >
        {tools.map((tool, i) => {
          const href = toolHref(tool);
          const isActive = activeSlug === tool.slug;
          const isMobileOpen = mobileSlug === tool.slug;

          return (
            <li
              key={tool.slug}
              data-tool-row
              ref={(el) => {
                if (el) rowRefs.current.set(tool.slug, el);
                else rowRefs.current.delete(tool.slug);
              }}
              tabIndex={0}
              onPointerEnter={() => openTool(tool.slug)}
              onPointerLeave={scheduleClose}
              onFocus={() => openTool(tool.slug)}
              onBlur={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                  scheduleClose();
                }
              }}
              className={`grid gap-4 py-7 outline-none transition-colors sm:grid-cols-[3.5rem_minmax(0,1fr)_auto] sm:items-center sm:gap-6 sm:py-8 ${
                isActive
                  ? "bg-[color-mix(in_oklab,var(--brand-500)_6%,transparent)]"
                  : "hover:bg-[color-mix(in_oklab,var(--brand-500)_4%,transparent)]"
              }`}
            >
              <span className="font-mono text-2xs text-muted">
                {String(i + 1).padStart(2, "0")}
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-2xl font-bold tracking-tight">
                    {tool.name}
                  </h2>
                  <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-brand-ink">
                    {tool.status}
                  </span>
                </div>
                <p className="mt-1.5 max-w-xl text-sm text-muted">
                  {tool.tagline}
                </p>
                <ul className="mt-3 flex flex-wrap gap-1.5">
                  {tool.stack.map((s) => (
                    <li
                      key={s}
                      className="rounded-full border border-line px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.08em] text-muted"
                    >
                      {s}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {coarse ? (
                  <FlairButton
                    type="button"
                    variant="ghost"
                    className="w-fit px-4! py-2! text-sm!"
                    aria-expanded={isMobileOpen}
                    onClick={() =>
                      setMobileSlug((s) =>
                        s === tool.slug ? null : tool.slug,
                      )
                    }
                  >
                    Preview
                  </FlairButton>
                ) : null}
                <FlairButton
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  variant="ghost"
                  className="w-fit px-4! py-2! text-sm!"
                >
                  Open
                  <ArrowUpRightIcon width={14} height={14} />
                </FlairButton>
              </div>
            </li>
          );
        })}
      </ul>

      {/* Desktop / hover preview — stays mounted to avoid flicker */}
      {!coarse ? (
        <ToolHoverPreview
          tool={activeTool ?? tools[0] ?? null}
          open={Boolean(activeTool)}
          style={previewStyle}
          onPointerEnter={clearClose}
          onPointerLeave={scheduleClose}
        />
      ) : null}

      {mobileTool ? (
        <ToolMobilePreview
          tool={mobileTool}
          onClose={() => setMobileSlug(null)}
        />
      ) : null}
    </>
  );
}
