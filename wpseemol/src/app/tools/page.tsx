import type { Metadata } from 'next';
import {
  breadcrumbSchema,
  graph,
  pageMetadata,
  webPageSchema,
} from '@/lib/seo';
import { getTools, toolHref } from '@/lib/tools';
import Reveal from '@/components/Reveal';
import { SectionHead } from '@/components/Section';
import FlairButton from '@/components/FlairButton';
import { ArrowUpRightIcon } from '@/components/Icons';
import ScrambleText from '@/components/ScrambleText';
import { CtaBand } from '@/components/Blocks';

export const metadata: Metadata = pageMetadata('tools');

export default function ToolsPage() {
  const tools = getTools();

  const jsonLd = graph([
    webPageSchema('tools'),
    breadcrumbSchema([
      { name: 'Home', path: '/' },
      { name: 'Tools', path: '/tools' },
    ]),
  ]);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <section className="shell pt-32 sm:pt-40">
        <Reveal>
          <SectionHead
            path="/tools"
            title={
              <span>
                <ScrambleText text="Tools I" duration={500} />{' '}
                <span className="grad-text">
                  <ScrambleText text="ship" duration={600} />
                </span>
              </span>
            }
            lede="Small, focused products in the wpseemol ecosystem — starting with Locate. More tools land here as they ship."
          />
        </Reveal>
      </section>

      <section className="shell py-16 sm:py-20" aria-label="All tools">
        <div className="grid gap-5 md:grid-cols-2">
          {tools.map((tool, i) => {
            const href = toolHref(tool);
            return (
              <Reveal key={tool.slug} delay={i * 0.06}>
                <article className="group flex h-full flex-col overflow-hidden rounded-2xl border bg-elev">
                  <div
                    className="relative min-h-36 border-b px-6 py-8 sm:px-7"
                    style={{
                      background:
                        'radial-gradient(ellipse at 20% 0%, color-mix(in oklab, var(--brand-500) 18%, transparent), transparent 60%)',
                    }}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span className="rounded-full border border-brand-500/35 bg-brand-500/10 px-3 py-1 font-mono text-2xs tracking-[0.14em] text-brand-ink uppercase">
                        {tool.status}
                      </span>
                      <span className="font-mono text-2xs text-muted">
                        {String(i + 1).padStart(2, '0')}
                      </span>
                    </div>
                    <h2 className="mt-6 font-display text-3xl font-bold tracking-tight">
                      {tool.name}
                    </h2>
                    <p className="mt-2 text-muted">{tool.tagline}</p>
                  </div>

                  <div className="flex flex-1 flex-col gap-5 px-6 py-6 sm:px-7">
                    <p className="text-sm leading-relaxed text-muted">
                      {tool.description}
                    </p>
                    <ul className="flex flex-wrap gap-2">
                      {tool.stack.map((s) => (
                        <li
                          key={s}
                          className="rounded-full border bg-surface px-3 py-1 font-mono text-2xs tracking-[0.08em] text-muted uppercase"
                        >
                          {s}
                        </li>
                      ))}
                    </ul>
                    <ul className="space-y-2">
                      {tool.highlights.map((h) => (
                        <li
                          key={h}
                          className="flex gap-2.5 text-sm text-muted"
                        >
                          <span
                            className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500"
                            aria-hidden
                          />
                          {h}
                        </li>
                      ))}
                    </ul>
                    <div className="mt-auto pt-2">
                      <FlairButton
                        href={href}
                        variant="ghost"
                        className="px-4! py-2! text-sm!"
                      >
                        Open {tool.name}
                        <ArrowUpRightIcon width={15} height={15} />
                      </FlairButton>
                    </div>
                  </div>
                </article>
              </Reveal>
            );
          })}
        </div>
      </section>

      <Reveal className="pb-8">
        <CtaBand />
      </Reveal>
    </>
  );
}
