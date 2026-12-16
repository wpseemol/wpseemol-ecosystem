"use client";

import { useEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import FlairButton from "@/components/FlairButton";
import { ArrowUpRightIcon } from "@/components/Icons";
import ToolScreenshot from "@/components/ToolScreenshot";
import { scrollToY } from "@/lib/lenis";
import { toolHref, type Tool } from "@/lib/tools";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
}

type Props = {
  tools: Tool[];
};

/**
 * Home tools stage — pinned copy + live preview.
 * Wheel/cursor scrub inside the preview (no scrollbar); page scroll swaps tools.
 */
export default function ToolsStage({ tools }: Props) {
  const sectionRef = useRef<HTMLElement>(null);
  const pinRef = useRef<HTMLDivElement>(null);
  const pinStRef = useRef<ScrollTrigger | null>(null);
  const clickLockRef = useRef<number | null>(null);
  const [active, setActive] = useState(0);
  const total = tools.length;
  const tool = tools[Math.min(active, Math.max(total - 1, 0))];

  useEffect(() => {
    const section = sectionRef.current;
    const pin = pinRef.current;
    if (!section || !pin || total < 1) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced || total === 1) {
      setActive(0);
      return;
    }

    const st = ScrollTrigger.create({
      trigger: section,
      start: "top top",
      end: () => `+=${Math.max(total, 2) * window.innerHeight * 0.55}`,
      pin: pin,
      scrub: 0.35,
      anticipatePin: 1,
      invalidateOnRefresh: true,
      onUpdate: (self) => {
        if (clickLockRef.current !== null) return;
        const idx = Math.min(
          total - 1,
          Math.floor(self.progress * total + 1e-6),
        );
        setActive(idx);
      },
    });
    pinStRef.current = st;

    return () => {
      st.kill();
      pinStRef.current = null;
    };
  }, [total]);

  const selectTool = (index: number) => {
    if (index === active || !tools[index]) return;
    clickLockRef.current = index;
    setActive(index);

    const st = pinStRef.current;
    if (st) {
      const span = Math.max(1, st.end - st.start);
      const target = st.start + (span * (index + 0.5)) / Math.max(total, 1);
      scrollToY(target, {
        duration: 0.6,
        onComplete: () => {
          clickLockRef.current = null;
        },
      });
      window.setTimeout(() => {
        if (clickLockRef.current === index) clickLockRef.current = null;
      }, 800);
    } else {
      clickLockRef.current = null;
    }
  };

  if (!tool) return null;

  const href = toolHref(tool);
  const provides = tool.highlights.slice(0, 3);

  return (
    <section
      ref={sectionRef}
      className="relative"
      aria-labelledby="home-tools-heading"
    >
      <div
        ref={pinRef}
        className="flex h-[100svh] max-h-[100svh] flex-col justify-center overflow-hidden py-4 sm:py-5"
      >
        <div className="shell flex h-full max-h-full w-full flex-col justify-center gap-5 lg:grid lg:max-h-[min(100%,42rem)] lg:grid-cols-[minmax(15rem,0.8fr)_minmax(0,1.3fr)] lg:items-stretch lg:gap-8 xl:gap-10">
          <div className="flex min-w-0 flex-col justify-center lg:py-1">
            <p className="font-mono text-2xs tracking-[0.18em] text-muted uppercase">
              Tools · {String(active + 1).padStart(2, "0")}/
              {String(total).padStart(2, "0")}
            </p>
            <h2 id="home-tools-heading" className="sr-only">
              Tools I build
            </h2>

            <h3 className="mt-2 font-display text-3xl font-extrabold tracking-[-0.03em] sm:text-4xl">
              {tool.name}
            </h3>
            <p className="mt-2 max-w-sm text-sm leading-snug text-muted sm:text-[15px]">
              {tool.tagline}
            </p>

            <div className="mt-5 max-w-sm">
              <p className="font-mono text-[10px] tracking-[0.14em] text-brand-ink uppercase">
                What I provide
              </p>
              <ul className="mt-2 space-y-2">
                {provides.map((item) => (
                  <li
                    key={item}
                    className="flex gap-2.5 text-sm leading-snug text-body"
                  >
                    <span
                      className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500"
                      aria-hidden
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-2">
              <FlairButton
                href={href}
                variant="primary"
                className="px-4! py-2! text-sm!"
              >
                Open
                <ArrowUpRightIcon width={14} height={14} />
              </FlairButton>
              <FlairButton
                href="/tools"
                variant="ghost"
                className="px-4! py-2! text-sm!"
              >
                All tools
              </FlairButton>
              <FlairButton
                href={`/contact?tool=${tool.slug}`}
                variant="ghost"
                className="px-4! py-2! text-sm!"
              >
                Hire similar
              </FlairButton>
            </div>

            {total > 1 ? (
              <div
                className="mt-5 flex max-w-xs gap-1.5"
                role="tablist"
                aria-label="Tools"
              >
                {tools.map((t, i) => (
                  <button
                    key={t.slug}
                    type="button"
                    role="tab"
                    aria-selected={i === active}
                    aria-label={t.name}
                    className={`h-1 flex-1 rounded-full transition-colors ${
                      i === active ? "bg-brand-500" : "bg-line"
                    }`}
                    onClick={() => selectTool(i)}
                  />
                ))}
              </div>
            ) : null}
            <p className="mt-3 max-w-xs font-mono text-[10px] tracking-[0.12em] text-muted uppercase">
              Scroll page to switch · cursor scrubs preview
            </p>
          </div>

          <div className="relative flex min-h-0 min-w-0 flex-1 flex-col lg:h-full">
            <div
              aria-hidden
              className="pointer-events-none absolute -inset-6 -z-10 rounded-[2rem] opacity-60 blur-2xl"
              style={{
                background:
                  "radial-gradient(ellipse at 50% 40%, color-mix(in oklab, var(--brand-500) 32%, transparent), transparent 65%)",
              }}
            />
            <div className="relative min-h-[14rem] w-full flex-1 sm:min-h-[18rem] lg:min-h-0">
              {tools.map((t, i) => (
                <ToolScreenshot
                  key={t.slug}
                  tool={t}
                  active={i === active}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
