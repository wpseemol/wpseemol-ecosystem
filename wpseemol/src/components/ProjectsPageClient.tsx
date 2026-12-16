"use client";

import { useRef } from "react";
import type { WorkingProject } from "@/lib/working-projects";
import { useProjectsPageAnimations } from "@/hooks/usePortfolioAnimations";
import ThreeBackdrop from "@/components/ThreeBackdrop";
import ProjectsPager from "@/components/ProjectsPager";
import FlairButton from "@/components/FlairButton";
import Magnetic from "@/components/Magnetic";
import ScrambleText from "@/components/ScrambleText";
import { ArrowUpRightIcon, GithubIcon } from "@/components/Icons";

export default function ProjectsPageClient({
  projects,
  pageSize,
  github,
}: {
  projects: WorkingProject[];
  pageSize: number;
  github: string;
}) {
  const scopeRef = useRef<HTMLElement>(null);
  const { progressRef } = useProjectsPageAnimations(scopeRef);

  return (
    <section ref={scopeRef} className="relative isolate overflow-hidden">
      <ThreeBackdrop className="min-h-[120vh]" />

      {/* Scroll progress — tactile page chrome */}
      <div
        className="pointer-events-none fixed inset-x-0 top-0 z-40 h-[2px] bg-transparent"
        aria-hidden
      >
        <span
          ref={progressRef}
          data-projects-progress
          className="block h-full w-full origin-left scale-x-0 bg-brand-500"
        />
      </div>

      <div className="shell relative z-1 pt-32 sm:pt-40">
        <div data-projects-intro>
          <p className="route-label">
            <span className="verb">GET</span>
            <span>/projects</span>
          </p>

          <h1 className="mt-3 font-display text-[clamp(2.5rem,7vw,4.25rem)] font-extrabold leading-[0.94] tracking-[-0.04em]">
            <ScrambleText text="Things I've" duration={500} />{" "}
            <span className="grad-text">
              <ScrambleText text="built" duration={600} />
            </span>
          </h1>

          <p className="mt-4 max-w-xl text-sm leading-relaxed text-muted sm:text-base">
            Each of these solved a specific problem. Wheel a live preview to
            walk the full page — when you hit the end, keep scrolling for the
            next project.
          </p>

          <div className="mt-8">
            <Magnetic strength={0.32}>
              <FlairButton
                href={github}
                target="_blank"
                rel="noopener noreferrer"
                variant="ghost"
              >
                <GithubIcon width={17} height={17} />
                More on GitHub
                <ArrowUpRightIcon width={15} height={15} />
              </FlairButton>
            </Magnetic>
          </div>
        </div>

        {projects.length > 0 ? (
          <div className="mt-12 sm:mt-14">
            <p className="route-label">
              <span className="verb">GET</span>
              <span>/projects</span>
            </p>
            <h2 className="mt-3 font-display text-2xl font-bold tracking-tight sm:text-3xl">
              All <span className="grad-text">projects</span>
            </h2>
            <p className="mt-3 max-w-prose text-sm text-muted">
              Live sites and GitHub builds — hover for depth, wheel to scrub
              each capture.
            </p>
            <ProjectsPager projects={projects} pageSize={pageSize} />
          </div>
        ) : null}
      </div>
    </section>
  );
}
