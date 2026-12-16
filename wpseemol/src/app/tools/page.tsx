import type { Metadata } from "next";
import {
  breadcrumbSchema,
  graph,
  pageMetadata,
  webPageSchema,
} from "@/lib/seo";
import { getTools, toolHref } from "@/lib/tools";
import Reveal from "@/components/Reveal";
import { SectionHead } from "@/components/Section";
import FlairButton from "@/components/FlairButton";
import { ArrowUpRightIcon } from "@/components/Icons";
import { CtaBand } from "@/components/Blocks";

export const metadata: Metadata = pageMetadata("tools");

export default function ToolsPage() {
  const tools = getTools();

  const jsonLd = graph([
    webPageSchema("tools"),
    breadcrumbSchema([
      { name: "Home", path: "/" },
      { name: "Tools", path: "/tools" },
    ]),
  ]);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <section className="shell pt-28 sm:pt-36">
        <Reveal>
          <SectionHead
            path="/tools"
            title="Tools I ship"
            lede="Live products in the wpseemol ecosystem. Open any one — they share the same API and Google login."
          />
        </Reveal>
      </section>

      <section className="shell py-12 sm:py-16" aria-label="All tools">
        <ul className="divide-y divide-line border-y border-line">
          {tools.map((tool, i) => {
            const href = toolHref(tool);
            return (
              <Reveal key={tool.slug} delay={i * 0.05}>
                <li className="grid gap-4 py-7 sm:grid-cols-[3.5rem_minmax(0,1fr)_auto] sm:items-center sm:gap-6 sm:py-8">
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
                  <FlairButton
                    href={href}
                    variant="ghost"
                    className="w-fit px-4! py-2! text-sm!"
                  >
                    Open
                    <ArrowUpRightIcon width={14} height={14} />
                  </FlairButton>
                </li>
              </Reveal>
            );
          })}
        </ul>
      </section>

      <Reveal className="pb-8">
        <CtaBand />
      </Reveal>
    </>
  );
}
