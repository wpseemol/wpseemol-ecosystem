"use client";

import { useRef } from "react";
import type { WorkingProject } from "@/lib/working-projects";
import { useProjectCardsReveal } from "@/hooks/usePortfolioAnimations";
import { ArrowUpRightIcon, GithubIcon } from "./Icons";
import ProjectPagePreview from "./ProjectPagePreview";
import ProjectCardTilt from "./ProjectCardTilt";

const LANG_COLOR: Record<string, string> = {
  PHP: "#8892BF",
  TypeScript: "#3178C6",
  JavaScript: "#F7DF1E",
  Blade: "#F7523F",
  CSS: "#563D7C",
  Liquid: "#7AB55C",
};

function yearOf(iso: string) {
  const y = iso ? iso.slice(0, 4) : "";
  return /^\d{4}$/.test(y) ? y : "";
}

function hostLabel(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

function WorkingProjectCard({
  project,
  priority,
}: {
  project: WorkingProject;
  priority?: boolean;
}) {
  const primaryHref = project.homepage || project.github;
  const isLive = Boolean(project.homepage);
  const tags = (
    project.technologies.length
      ? project.technologies
      : project.languages.length
        ? project.languages
        : [project.language]
  ).slice(0, 5);

  return (
    <ProjectCardTilt className="h-full">
      <article
        data-project-card
        className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-elev/85 backdrop-blur-xs transition-[border-color,box-shadow] duration-500 hover:border-[color-mix(in_oklab,var(--brand-500)_45%,transparent)] hover:shadow-[0_22px_48px_-22px_rgb(var(--c-glow-a)/0.55)]"
      >
        <div className="relative">
          <ProjectPagePreview
            src={project.screenshot}
            alt={`${project.name} live website screenshot`}
            live={isLive}
            priority={priority}
            className="rounded-none border-0 border-b border-line"
          />
        </div>

        <div className="relative z-1 flex flex-1 flex-col p-6 sm:p-7">
          <div className="flex items-start justify-between gap-4">
            <span className="inline-flex items-center gap-2 font-mono text-2xs text-muted">
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{
                  background:
                    LANG_COLOR[project.language] ?? "var(--brand-400)",
                }}
              />
              {project.language}
            </span>
            <span className="font-mono text-2xs text-muted">
              {yearOf(project.updated) || yearOf(project.created)}
            </span>
          </div>

          <h2 className="mt-4 font-display text-xl font-bold tracking-tight sm:text-2xl">
            <a
              href={primaryHref}
              target="_blank"
              rel="noopener noreferrer"
              className="text-inherit transition-colors hover:text-brand-ink"
            >
              {project.name}
            </a>
          </h2>

          <p className="mt-3 max-w-prose text-sm leading-relaxed text-muted">
            {project.description || project.detail}
          </p>

          {(project.framework || project.cms) && (
            <dl className="mt-4 grid gap-1.5 font-mono text-2xs text-muted sm:grid-cols-2">
              {project.framework ? (
                <div>
                  <dt className="inline uppercase tracking-[0.14em] opacity-60">
                    Framework{" "}
                  </dt>
                  <dd className="inline text-body">{project.framework}</dd>
                </div>
              ) : null}
              {project.cms ? (
                <div>
                  <dt className="inline uppercase tracking-[0.14em] opacity-60">
                    CMS{" "}
                  </dt>
                  <dd className="inline text-body">{project.cms}</dd>
                </div>
              ) : null}
            </dl>
          )}

          <div className="mt-5 flex flex-wrap gap-1.5">
            {tags.map((t) => (
              <span
                key={t}
                className="rounded-full border border-line px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.08em] text-muted transition-colors group-hover:border-[color-mix(in_oklab,var(--brand-500)_35%,transparent)]"
              >
                {t}
              </span>
            ))}
          </div>

          <div className="relative z-2 mt-auto flex flex-wrap items-center gap-x-5 gap-y-3 border-t border-line pt-5">
            {isLive ? (
              <a
                href={project.homepage}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-ink transition-colors hover:text-accent-500"
              >
                {hostLabel(project.homepage!)}
                <ArrowUpRightIcon
                  width={15}
                  height={15}
                  className="transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                />
              </a>
            ) : null}

            <a
              href={project.github}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted transition-colors hover:text-brand-ink"
            >
              <GithubIcon width={15} height={15} />
              GitHub
              <ArrowUpRightIcon width={14} height={14} />
            </a>
          </div>
        </div>
      </article>
    </ProjectCardTilt>
  );
}

export default function WorkingProjects({
  projects,
}: {
  projects: WorkingProject[];
  startIndex?: number;
}) {
  const gridRef = useRef<HTMLDivElement>(null);
  const depKey = projects.map((p) => p.slug).join(",");
  useProjectCardsReveal(gridRef, [depKey]);

  if (!projects.length) return null;

  return (
    <div
      ref={gridRef}
      className="mx-auto mt-10 grid w-full max-w-5xl gap-6 md:grid-cols-2 md:gap-8"
    >
      {projects.map((p, i) => (
        <WorkingProjectCard
          key={p.slug}
          project={p}
          priority={i < 2}
        />
      ))}
    </div>
  );
}
