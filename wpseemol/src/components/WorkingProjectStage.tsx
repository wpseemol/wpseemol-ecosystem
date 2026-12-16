"use client";

import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import type { WorkingProject } from "@/lib/working-projects";
import { scrollToY } from "@/lib/lenis";
import {
  clearFieldAtmosphere,
  projectAccent,
  setFieldAtmosphere,
} from "@/lib/field-atmosphere";
import { ArrowUpRightIcon, GithubIcon } from "./Icons";
import ProjectPagePreview from "./ProjectPagePreview";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
}

function hostLabel(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

/**
 * Working projects — full-width stage, oversized title, scroll swaps projects.
 */
export default function WorkingProjectStage({
  projects,
  titleAs = "h3",
}: {
  projects: WorkingProject[];
  /** Use h1 on /projects so the active name is the page title. */
  titleAs?: "h1" | "h3";
}) {
  const sectionRef = useRef<HTMLElement>(null);
  const pinRef = useRef<HTMLDivElement>(null);
  const copyRef = useRef<HTMLDivElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const pinStRef = useRef<ScrollTrigger | null>(null);
  const clickLockRef = useRef<number | null>(null);
  const showRef = useRef<(index: number, instant?: boolean) => void>(() => {});
  const [active, setActive] = useState(0);

  const total = projects.length;
  const project = projects[Math.min(active, Math.max(total - 1, 0))];

  useEffect(() => {
    const section = sectionRef.current;
    const pinEl = pinRef.current;
    const copy = copyRef.current;
    const preview = previewRef.current;
    if (!section || !pinEl || !copy || !preview || total < 1) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let last = -1;

    const syncField = (index: number, progress: number, pulse: boolean) => {
      if (!pinStRef.current?.isActive) return;
      const p = projects[index];
      if (!p) return;
      setFieldAtmosphere({
        accent: projectAccent(p.slug, index),
        progress,
        intensity: 1,
        ...(pulse ? { pulse: performance.now() } : {}),
      });
    };

    const show = (index: number, instant = false) => {
      if (index === last && !instant) return;
      if (!projects[index]) return;
      const dir = index >= last ? 1 : -1;
      const progress = (index + 0.5) / Math.max(total, 1);
      syncField(index, progress, !instant);

      if (instant || reduced) {
        gsap.set([copy, preview], { y: 0, opacity: 1 });
        setActive(index);
        last = index;
        return;
      }

      const tl = gsap.timeline({ defaults: { ease: "power3.out" } });
      tl.to([copy, preview], {
        y: dir * -18,
        opacity: 0,
        duration: 0.22,
        ease: "power2.in",
        stagger: 0.04,
      })
        .add(() => {
          flushSync(() => setActive(index));
          gsap.set([copy, preview], { y: dir * 28, opacity: 0 });
        })
        .to([copy, preview], {
          y: 0,
          opacity: 1,
          duration: 0.5,
          stagger: 0.06,
          ease: "power3.out",
        });

      last = index;
    };

    showRef.current = show;

    if (reduced) {
      show(0, true);
      return;
    }

    const ctx = gsap.context(() => {
      const pin = ScrollTrigger.create({
        trigger: section,
        start: "top top",
        end: () => `+=${Math.max(total, 2) * window.innerHeight * 0.62}`,
        pin: pinEl,
        pinType: "transform",
        scrub: 0.45,
        anticipatePin: 1,
        invalidateOnRefresh: true,
        onToggle: (self) => {
          if (!self.isActive) {
            clearFieldAtmosphere();
            return;
          }
          const idx = Math.min(
            total - 1,
            Math.floor(self.progress * total + 1e-6),
          );
          syncField(idx, self.progress, true);
        },
        onUpdate: (self) => {
          if (clickLockRef.current !== null) {
            setFieldAtmosphere({
              progress: self.progress,
              intensity: 1,
            });
            return;
          }
          const idx = Math.min(
            total - 1,
            Math.floor(self.progress * total + 1e-6),
          );
          show(idx);
          if (self.isActive) {
            setFieldAtmosphere({
              progress: self.progress,
              intensity: 1,
            });
          }
        },
        onRefresh: (self) => {
          if (clickLockRef.current !== null) return;
          const idx = Math.min(
            total - 1,
            Math.floor(self.progress * total + 1e-6),
          );
          show(idx, true);
        },
      });
      pinStRef.current = pin;
      show(0, true);
    }, section);

    return () => {
      clearFieldAtmosphere();
      pinStRef.current?.kill(true);
      pinStRef.current = null;
      ctx.revert();
    };
  }, [projects, total]);

  const selectProject = (index: number) => {
    if (index === active || !projects[index]) return;
    clickLockRef.current = index;
    showRef.current(index, true);

    const st = pinStRef.current;
    if (st) {
      const span = Math.max(1, st.end - st.start);
      const target =
        st.start + (span * (index + 0.5)) / Math.max(total, 1);
      scrollToY(target, {
        duration: 0.65,
        onComplete: () => {
          clickLockRef.current = null;
        },
      });
      window.setTimeout(() => {
        if (clickLockRef.current === index) clickLockRef.current = null;
      }, 850);
    } else {
      clickLockRef.current = null;
    }
  };

  if (!project) return null;

  const primaryHref = project.homepage || project.github;
  const isLive = Boolean(project.homepage);
  const TitleTag = titleAs;
  const tags = (
    project.technologies.length
      ? project.technologies
      : project.languages.length
        ? project.languages
        : [project.language]
  ).slice(0, 5);

  return (
    <section
      ref={sectionRef}
      className="relative"
      aria-labelledby="working-heading"
    >
      <div
        ref={pinRef}
        className="flex h-[100svh] max-h-[100svh] flex-col justify-center overflow-hidden"
      >
        <div className="shell grid h-full max-h-full w-full grid-rows-[auto_minmax(0,1fr)] gap-4 py-5 sm:gap-5 sm:py-6 lg:grid-rows-1 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.15fr)] lg:items-center lg:gap-10 xl:gap-12">
          {/* Copy — oversized title */}
          <div
            ref={copyRef}
            className="flex min-h-0 min-w-0 flex-col justify-center will-change-transform"
          >
            <p
              id="working-heading"
              className="font-mono text-2xs uppercase tracking-[0.18em] text-muted"
              aria-live="polite"
            >
              Projects · {String(active + 1).padStart(2, "0")}/
              {String(total).padStart(2, "0")}
              <span className="mx-2 opacity-40">·</span>
              {isLive ? "Live" : "Source"}
            </p>

            <TitleTag className="mt-2 font-display text-[clamp(2.75rem,8vw,5.75rem)] font-extrabold leading-[0.92] tracking-[-0.045em] text-body">
              <a
                href={primaryHref}
                target="_blank"
                rel="noopener noreferrer"
                className="transition-colors hover:text-brand-ink"
              >
                {project.name}
              </a>
            </TitleTag>

            <p className="mt-4 max-w-lg text-[15px] leading-relaxed text-muted sm:mt-5 sm:text-base">
              {project.description || project.detail}
            </p>

            <div className="mt-4 flex flex-wrap gap-1.5 sm:mt-5">
              {tags.map((t) => (
                <span
                  key={t}
                  className="rounded-full border border-line px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.08em] text-muted"
                >
                  {t}
                </span>
              ))}
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 sm:mt-6">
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

            {total > 1 ? (
              <div
                className="mt-6 flex max-w-md gap-1.5"
                role="tablist"
                aria-label="Projects"
              >
                {projects.map((p, i) => (
                  <button
                    key={p.slug}
                    type="button"
                    role="tab"
                    aria-selected={i === active}
                    aria-label={p.name}
                    className={`h-1 flex-1 rounded-full transition-colors ${
                      i === active ? "bg-brand-500" : "bg-line"
                    }`}
                    onClick={() => selectProject(i)}
                  />
                ))}
              </div>
            ) : null}
          </div>

          {/* Preview — explicit size so absolute screenshot can paint */}
          <div
            ref={previewRef}
            className="relative flex min-h-0 min-w-0 flex-col will-change-transform lg:h-full lg:justify-center"
          >
            <div className="relative aspect-[16/10] w-full overflow-hidden rounded-xl border border-line bg-elev shadow-[0_24px_60px_-30px_rgb(0_0_0_/0.55)] sm:rounded-2xl lg:aspect-auto lg:h-[min(58vh,28rem)] lg:max-h-full">
              <div className="absolute inset-0">
                <ProjectPagePreview
                  key={project.slug}
                  src={project.screenshot}
                  alt={`${project.name} website screenshot`}
                  live={isLive}
                  priority={active === 0}
                  className="!aspect-auto !h-full !min-h-full w-full border-0"
                />
              </div>
            </div>
            <p className="mt-2.5 font-mono text-[10px] uppercase tracking-[0.14em] text-muted">
              Scroll to switch projects
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
