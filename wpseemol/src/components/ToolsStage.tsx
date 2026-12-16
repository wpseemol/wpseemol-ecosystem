'use client';

import { useEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import FlairButton from '@/components/FlairButton';
import { ArrowUpRightIcon } from '@/components/Icons';
import { toolHref, type Tool } from '@/lib/tools';

if (typeof window !== 'undefined') {
  gsap.registerPlugin(ScrollTrigger);
}

type Props = {
  tools: Tool[];
};

/**
 * Home tools stage — scroll advances the active tool (pin + scrub).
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

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced || total === 1) {
      setActive(0);
      return;
    }

    const st = ScrollTrigger.create({
      trigger: section,
      start: 'top top',
      end: () => `+=${Math.max(total, 2) * window.innerHeight * 0.7}`,
      pin: pin,
      scrub: 0.45,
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
        className="flex min-h-[min(100svh,780px)] items-center py-10"
      >
        <div className="shell grid w-full items-center gap-10 lg:grid-cols-[1fr_1.05fr] lg:gap-14">
          <div className="min-w-0">
            <p className="font-mono text-2xs tracking-[0.18em] text-muted uppercase">
              /tools · {String(active + 1).padStart(2, '0')} /{' '}
              {String(total).padStart(2, '0')}
            </p>
            <h2
              id="tools-stage-heading"
              className="mt-3 font-display text-3xl font-bold tracking-tight sm:text-4xl lg:text-5xl"
            >
              {tool.name}
            </h2>
            <p className="mt-3 max-w-md text-lg text-muted">{tool.tagline}</p>
            <p className="mt-4 max-w-lg text-sm leading-relaxed text-muted sm:text-[15px]">
              {tool.description}
            </p>

            <ul className="mt-6 flex flex-wrap gap-2">
              {tool.stack.map((s) => (
                <li
                  key={s}
                  className="rounded-full border bg-elev px-3 py-1 font-mono text-2xs tracking-[0.08em] text-muted uppercase"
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
              <FlairButton href="/tools" variant="ghost" className="px-5! py-2.5!">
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
                      i === active ? 'bg-brand-500' : 'bg-line'
                    }`}
                    onClick={() => setActive(i)}
                  />
                ))}
              </div>
            ) : null}
          </div>

          <div className="relative overflow-hidden rounded-2xl border bg-elev">
            <div
              aria-hidden
              className="pointer-events-none absolute inset-0 opacity-80"
              style={{
                background:
                  'radial-gradient(ellipse at 30% 20%, color-mix(in oklab, var(--brand-500) 22%, transparent), transparent 55%), radial-gradient(ellipse at 80% 80%, color-mix(in oklab, var(--brand-600) 12%, transparent), transparent 50%)',
              }}
            />
            <div className="relative flex min-h-[320px] flex-col justify-between p-6 sm:min-h-[400px] sm:p-8">
              <div className="flex items-start justify-between gap-4">
                <span className="rounded-full border border-brand-500/35 bg-brand-500/10 px-3 py-1 font-mono text-2xs tracking-[0.14em] text-brand-ink uppercase">
                  {tool.status}
                </span>
                <span className="font-mono text-2xs text-muted uppercase tracking-[0.16em]">
                  wpseemol tool
                </span>
              </div>

              <div>
                <p className="font-display text-4xl font-bold tracking-tight sm:text-5xl">
                  {tool.name}
                </p>
                <ul className="mt-6 space-y-3">
                  {tool.highlights.map((h) => (
                    <li
                      key={h}
                      className="flex gap-3 text-sm text-muted"
                    >
                      <span
                        className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500"
                        aria-hidden
                      />
                      <span>{h}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <p className="font-mono text-2xs text-muted">
                Scroll to browse · tap Open to launch
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
