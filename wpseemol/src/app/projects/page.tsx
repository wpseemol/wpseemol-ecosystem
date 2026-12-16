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
import ProjectsPageClient from "@/components/ProjectsPageClient";

export const metadata: Metadata = pageMetadata("projects");

export default function ProjectsPage() {
  const { pageSize } = getProjectsConfig();
  const working = getWorkingProjects();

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

      <ProjectsPageClient
        projects={working}
        pageSize={pageSize}
        github={github}
      />

      <TechMarquee />

      <Reveal className="pt-24 pb-8 sm:pt-28">
        <CtaBand />
      </Reveal>
    </>
  );
}
