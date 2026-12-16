import type { Metadata } from "next";
import {
  breadcrumbSchema,
  graph,
  pageMetadata,
  webPageSchema,
} from "@/lib/seo";
import { getTools } from "@/lib/tools";
import Reveal from "@/components/Reveal";
import { SectionHead } from "@/components/Section";
import { CtaBand } from "@/components/Blocks";
import ToolsList from "@/components/ToolsList";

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
            lede="Live products in the wpseemol ecosystem. Hover a row for a scrollable preview — or open any one. They share the same API and Google login."
          />
        </Reveal>
      </section>

      <section className="shell py-12 sm:py-16" aria-label="All tools">
        <ToolsList tools={tools} />
      </section>

      <Reveal className="pb-8">
        <CtaBand />
      </Reveal>
    </>
  );
}
