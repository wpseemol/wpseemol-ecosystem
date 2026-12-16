"use client";

import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import type { WorkingProject } from "@/lib/working-projects";
import { ArrowUpRightIcon, GithubIcon } from "./Icons";
import ProjectPagePreview from "./ProjectPagePreview";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
}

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

function ProjectDesignRow({
  project,
  index,
  priority,
}: {
  project: WorkingProject;
  index: number;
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
  const year = yearOf(project.updated) || yearOf(project.created);
  const flip = index % 2 === 1;

  return (
    <article
      data-project-row
      className="group relative grid items-center gap-8 border-t border-line py-14 sm:gap-10 sm:py-16 lg:grid-cols-2 lg:gap-12 xl:gap-16"
    >
      <div
        className={`min-w-0 ${flip ? "lg:order-2" : ""}`}
      >
        <p className="font-mono text-2xs uppercase tracking-[0.18em] text-muted">
          {String(index + 1).padStart(2, "0")}
          <span className="mx-2 opacity-40">·</span>
          {isLive ? "Live" : "Source"}
          {year ? (
            <>
              <span className="mx-2 opacity-40">·</span>
              {year}
            </>
          ) : null}
        </p>

        <h2 className="mt-3 font-display text-[clamp(2rem,5.5vw,3.75rem)] font-extrabold leading-[0.94] tracking-[-0.04em] text-body">
          <a
            href={primaryHref}
            target="_blank"
            rel="noopener noreferrer"
            className="transition-colors hover:text-brand-ink"
          >
            {project.name}
          </a>
        </h2>

        <p className="mt-4 max-w-prose text-[15px] leading-relaxed text-muted sm:mt-5 sm:text-base">
          {project.detail || project.description}
        </p>

        {(project.framework || project.cms) && (
          <dl className="mt-5 flex flex-wrap gap-x-6 gap-y-2 font-mono text-2xs text-muted">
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
              className="rounded-full border border-line px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.08em] text-muted"
            >
              {t}
            </span>
          ))}
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2">
          {isLive ? (
            <a
              href={project.homepage}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-ink transition-colors hover:text-accent-500"
            >
              {hostLabel(project.homepage!)}
              <ArrowUpRightIcon width={15} height={15} />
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
          </a>
        </div>
      </div>

      <div className={`min-w-0 ${flip ? "lg:order-1" : ""}`}>
        <div className="relative aspect-[16/10] w-full overflow-hidden rounded-xl border border-line bg-elev shadow-[0_24px_60px_-30px_rgb(0_0_0_/0.45)] sm:rounded-2xl">
          <div className="absolute inset-0">
            <ProjectPagePreview
              src={project.screenshot}
              alt={`${project.name} website design`}
              live={isLive}
              priority={priority}
              className="!aspect-auto !h-full !min-h-full w-full border-0"
            />
          </div>
        </div>
      </div>
    </article>
  );
}

export default function WorkingProjects({
  projects,
  startIndex = 0,
}: {
  projects: WorkingProject[];
  /** Absolute index offset when paginated (for 01, 02 numbering). */
  startIndex?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = ref.current;
    if (!root || !projects.length) return;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const ctx = gsap.context(() => {
      gsap.utils.toArray<HTMLElement>("[data-project-row]").forEach((row) => {
        const copy = row.children[0] as HTMLElement | undefined;
        const preview = row.children[1] as HTMLElement | undefined;
        if (!copy || !preview) return;

        gsap.fromTo(
          [copy, preview],
          { y: 36, autoAlpha: 0.35 },
          {
            y: 0,
            autoAlpha: 1,
            ease: "none",
            stagger: 0.06,
            scrollTrigger: {
              trigger: row,
              start: "top 88%",
              end: "top 52%",
              scrub: 0.9,
            },
          },
        );
      });
    }, root);

    return () => ctx.revert();
  }, [projects]);

  if (!projects.length) return null;

  return (
    <div ref={ref} className="mt-4 border-b border-line">
      {projects.map((p, i) => (
        <ProjectDesignRow
          key={p.slug}
          project={p}
          index={startIndex + i}
          priority={i === 0}
        />
      ))}
    </div>
  );
}
