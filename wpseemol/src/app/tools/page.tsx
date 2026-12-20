import type { Metadata } from "next";
import {
  BASE_URL,
  breadcrumbSchema,
  graph,
  pageMetadata,
  webPageSchema,
} from "@/lib/seo";
import { getTools, toolHref } from "@/lib/tools";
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
    {
      "@type": "ItemList",
      "@id": `${BASE_URL}/tools#list`,
      name: "Tools by Seemol Chakroborti (wpseemol)",
      itemListElement: tools
        .filter((t) => t.status !== "soon")
        .map((t, i) => ({
          "@type": "ListItem",
          position: i + 1,
          item: {
            "@type": "WebApplication",
            name: `${t.name} by wpseemol`,
            description: t.description,
            url: toolHref(t),
            applicationCategory:
              t.slug === "tic-tac-toe" || t.slug === "sudoku"
                ? "GameApplication"
                : "UtilitiesApplication",
            operatingSystem: "Web",
            isAccessibleForFree: true,
            offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
            author: { "@id": `${BASE_URL}/#person` },
          },
        })),
    },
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
