"use client";

import { useEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import FlairButton from "@/components/FlairButton";
import { ArrowUpRightIcon } from "@/components/Icons";
import ToolScreenshot from "@/components/ToolScreenshot";
import { toolHref, type Tool } from "@/lib/tools";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
}

type Props = {
  tools: Tool[];
};

/**
 * Home tools stage — pin + scrub; screenshot frame swaps with the active tool.
 */
export default function ToolsStage({ tools }: Props) {
  const sectionRef = useRef<HTMLElement>(null);
  const pinRef = useRef<HTMLDivElement>(null);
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
      end: () => `+=${Math.max(total, 2) * window.innerHeight * 0.85}`,
      pin: pin,
      scrub: 0.4,
      anticipatePin: 1,
      onUpdate: (self) => {
        const idx = Math.min(
          total - 1,
          Math.floor(self.progress * total + 1e-6),
        );
        setActive(idx);
      },
    });

    return () => {
      st.kill();
    };
  }, [total]);

  if (!tool) return null;

  const href = toolHref(tool);

  return (
    <section
      ref={sectionRef}
      className="relative"
      aria-labelledby="tools-stage-heading"
    >
      <div
        ref={pinRef}
        className="flex min-h-[min(100svh,820px)] items-center py-10"
      >
        <div className="shell grid w-full items-center gap-10 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.1fr)] lg:gap-12 xl:gap-16">
          <div className="min-w-0">
            <p className="font-mono text-2xs tracking-[0.18em] text-muted uppercase">
              /tools · {String(active + 1).padStart(2, "0")} /{" "}
              {String(total).padStart(2, "0")}
            </p>
            <h2
              id="tools-stage-heading"
              key={tool.slug + "-title"}
              className="mt-3 font-display text-3xl font-bold tracking-tight sm:text-4xl lg:text-5xl"
            >
              {tool.name}
            </h2>
            <p
              key={tool.slug + "-tag"}
              className="mt-3 max-w-md text-lg text-muted"
            >
              {tool.tagline}
            </p>
            <p
              key={tool.slug + "-desc"}
              className="mt-4 max-w-lg text-sm leading-relaxed text-muted sm:text-[15px]"
            >
              {tool.description}
            </p>

            <ul className="mt-6 flex flex-wrap gap-2">
              {tool.stack.map((s) => (
                <li
                  key={s}
                  className="rounded-full border border-line bg-elev px-3 py-1 font-mono text-2xs tracking-[0.08em] text-muted uppercase"
                >
                  {s}
                </li>
              ))}
            </ul>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <FlairButton
                href={href}
                variant="primary"
                className="px-5! py-2.5!"
              >
                Open {tool.name}
                <ArrowUpRightIcon width={16} height={16} />
              </FlairButton>
              <FlairButton
                href="/tools"
                variant="ghost"
                className="px-5! py-2.5!"
              >
                All tools
              </FlairButton>
            </div>

            {total > 1 ? (
              <div
                className="mt-10 flex gap-2"
                role="tablist"
                aria-label="Tools"
              >
                {tools.map((t, i) => (
                  <button
                    key={t.slug}
                    type="button"
                    role="tab"
                    aria-selected={i === active}
                    className={`h-1.5 flex-1 rounded-full transition-colors ${
                      i === active ? "bg-brand-500" : "bg-line"
                    }`}
                    onClick={() => setActive(i)}
                  />
                ))}
              </div>
            ) : null}
          </div>

          <div className="relative mx-auto w-full max-w-[34rem] lg:max-w-none">
            <div
              aria-hidden
              className="pointer-events-none absolute -inset-8 -z-10 rounded-[2rem] opacity-70 blur-2xl"
              style={{
                background:
                  "radial-gradient(ellipse at 40% 30%, color-mix(in oklab, var(--brand-500) 28%, transparent), transparent 60%)",
              }}
            />
            <div className="relative aspect-[4/3] w-full sm:aspect-[16/11]">
              {tools.map((t, i) => (
                <ToolScreenshot
                  key={t.slug}
                  tool={t}
                  active={i === active}
                />
              ))}
            </div>
            <p className="mt-4 text-center font-mono text-2xs uppercase tracking-[0.14em] text-muted lg:text-left">
              Scroll to switch tools · screenshot updates live
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
