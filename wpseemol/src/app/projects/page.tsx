import type { Metadata } from "next";
import site from "@/data/site.json";
import {
  abs,
  breadcrumbSchema,
  graph,
  pageMetadata,
  projectsSchema,
  webPageSchema,
} from "@/lib/seo";
import {
  getProjectsConfig,
  getWorkingProjects,
} from "@/lib/working-projects";

import Reveal from "@/components/Reveal";
import { CtaBand, TechMarquee } from "@/components/Blocks";
import WorkingProjectStage from "@/components/WorkingProjectStage";
import FlairButton from "@/components/FlairButton";
import { ArrowUpRightIcon, GithubIcon } from "@/components/Icons";

export const metadata: Metadata = pageMetadata("projects");

export default function ProjectsPage() {
  const { home } = getProjectsConfig();
  const working = getWorkingProjects({
    order: home.length ? home : undefined,
  });

  const jsonLd = graph([
    webPageSchema("projects"),
    projectsSchema(),
    breadcrumbSchema([
      { name: "Home", path: "/" },
      { name: "Projects", path: "/projects" },
    ]),
    {
      "@type": "CollectionPage",
      url: abs("/projects"),
      name: "Projects by Seemol Chakroborti",
      description: working.map((p) => p.name).join(" · "),
    },
  ]);

  const github = site.socials.find((s) => s.icon === "github")?.url ?? "#";

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* Slim bar — stage owns the first viewport */}
      <div className="shell flex flex-wrap items-center justify-between gap-4 pt-24 sm:pt-28">
        <p className="route-label">
          <span className="verb">GET</span>
          <span>/projects</span>
        </p>
        <FlairButton
          href={github}
          target="_blank"
          rel="noopener noreferrer"
          variant="ghost"
          className="px-4 py-2"
        >
          <GithubIcon width={16} height={16} />
          GitHub
          <ArrowUpRightIcon width={14} height={14} />
        </FlairButton>
      </div>

      {working.length > 0 ? (
        <WorkingProjectStage projects={working} titleAs="h1" />
      ) : null}

      <TechMarquee />

      <Reveal className="pt-24 pb-8 sm:pt-28">
        <CtaBand />
      </Reveal>
    </>
  );
}
