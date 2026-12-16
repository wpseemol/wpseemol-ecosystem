"use client";

import { useEffect, useMemo, useRef, useState } from "react";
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

type DemandId = "all" | "live" | "shopify" | "wordpress" | "custom" | "next";

const DEMANDS: { id: DemandId; label: string; hint: string }[] = [
  { id: "all", label: "All work", hint: "Everything featured" },
  { id: "live", label: "Live sites", hint: "Shipped & online" },
  { id: "shopify", label: "Shopify", hint: "Storefront demand" },
  { id: "wordpress", label: "WordPress", hint: "CMS / editorial" },
  { id: "next", label: "Next.js", hint: "App / product UI" },
  { id: "custom", label: "Custom stack", hint: "API + dashboard" },
];

function matchesDemand(p: WorkingProject, demand: DemandId): boolean {
  if (demand === "all") return true;
  if (demand === "live") return Boolean(p.homepage);
  const hay = `${p.cms} ${p.framework} ${p.technologies.join(" ")}`.toLowerCase();
  if (demand === "shopify") return hay.includes("shopify");
  if (demand === "wordpress") return hay.includes("wordpress");
  if (demand === "next") return hay.includes("next");
  if (demand === "custom") {
    return (
      p.cms.toLowerCase().includes("custom") ||
      hay.includes("laravel") ||
      hay.includes("api")
    );
  }
  return true;
}

function hostLabel(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

/**
 * Working projects — demand filters + mirrored layout (preview left, copy right).
 * Visually distinct from ToolsStage (copy left / preview right).
 */
export default function WorkingProjectStage({
  projects,
  titleAs = "h3",
}: {
  projects: WorkingProject[];
  titleAs?: "h1" | "h3";
}) {
  const sectionRef = useRef<HTMLElement>(null);
  const pinRef = useRef<HTMLDivElement>(null);
  const copyRef = useRef<HTMLDivElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const pinStRef = useRef<ScrollTrigger | null>(null);
  const clickLockRef = useRef<number | null>(null);
  const showRef = useRef<(index: number, instant?: boolean) => void>(() => {});
  const [demand, setDemand] = useState<DemandId>("all");
  const [active, setActive] = useState(0);

  const filtered = useMemo(
    () => projects.filter((p) => matchesDemand(p, demand)),
    [projects, demand],
  );

  const total = filtered.length;
  const project = filtered[Math.min(active, Math.max(total - 1, 0))];

  // Reset active when demand filter changes
  useEffect(() => {
    setActive(0);
    clickLockRef.current = null;
  }, [demand]);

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
      const p = filtered[index];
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
      if (!filtered[index]) return;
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
  }, [filtered, total]);

  const selectProject = (index: number) => {
    if (index === active || !filtered[index]) return;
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

  const availableDemands = DEMANDS.filter(
    (d) => d.id === "all" || projects.some((p) => matchesDemand(p, d.id)),
  );

  if (!project && filtered.length === 0) {
    return (
      <section className="shell py-16" aria-labelledby="working-heading">
        <p
          id="working-heading"
          className="font-mono text-2xs uppercase tracking-[0.18em] text-muted"
        >
          Projects
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          {availableDemands.map((d) => (
            <DemandChip
              key={d.id}
              active={demand === d.id}
              label={d.label}
              onClick={() => setDemand(d.id)}
            />
          ))}
        </div>
        <p className="mt-8 text-sm text-muted">
          No projects match this demand — try another filter.
        </p>
      </section>
    );
  }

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
        className="flex h-[100svh] max-h-[100svh] flex-col overflow-hidden"
      >
        {/* Demand bar — unique to projects, not used on tools */}
        <div className="shell shrink-0 pt-5 sm:pt-6">
          <div className="flex flex-col gap-3 border-b border-line pb-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p
                id="working-heading"
                className="font-mono text-2xs uppercase tracking-[0.18em] text-muted"
              >
                What do you need built?
              </p>
              <p className="mt-1 text-sm text-muted">
                Pick a demand — we show matching projects.
              </p>
            </div>
            <div
              className="flex max-w-full flex-wrap gap-1.5"
              role="tablist"
              aria-label="Project demand"
            >
              {availableDemands.map((d) => (
                <DemandChip
                  key={d.id}
                  active={demand === d.id}
                  label={d.label}
                  onClick={() => setDemand(d.id)}
                />
              ))}
            </div>
          </div>
        </div>

        {/* Mirrored vs tools: preview LEFT, copy RIGHT + vertical index */}
        <div className="shell grid min-h-0 flex-1 grid-rows-[minmax(0,1fr)_auto] gap-4 py-4 sm:gap-5 sm:py-5 lg:grid-rows-1 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.85fr)_auto] lg:items-center lg:gap-8 xl:gap-10">
          <div
            ref={previewRef}
            className="relative order-1 flex min-h-0 min-w-0 flex-col will-change-transform lg:order-none lg:h-full lg:justify-center"
          >
            <div className="relative aspect-[16/10] w-full overflow-hidden rounded-xl border border-line bg-elev shadow-[0_24px_60px_-30px_rgb(0_0_0_/0.55)] sm:rounded-2xl lg:aspect-auto lg:h-[min(56vh,26rem)] lg:max-h-full">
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
            <p className="mt-2 font-mono text-[10px] uppercase tracking-[0.14em] text-muted">
              Cursor / wheel scrolls preview · page scroll switches project
            </p>
          </div>

          <div
            ref={copyRef}
            className="order-2 flex min-h-0 min-w-0 flex-col justify-center will-change-transform lg:order-none"
          >
            <p
              className="font-mono text-2xs uppercase tracking-[0.18em] text-brand-ink"
              aria-live="polite"
            >
              Client ask · {String(active + 1).padStart(2, "0")}/
              {String(total).padStart(2, "0")}
              <span className="mx-2 text-muted opacity-40">·</span>
              <span className="text-muted">{isLive ? "Live" : "Source"}</span>
            </p>

            <TitleTag className="mt-2 font-display text-[clamp(2rem,5.5vw,3.75rem)] font-extrabold leading-[0.95] tracking-[-0.04em] text-body">
              <a
                href={primaryHref}
                target="_blank"
                rel="noopener noreferrer"
                className="transition-colors hover:text-brand-ink"
              >
                {project.name}
              </a>
            </TitleTag>

            <p className="mt-3 max-w-md text-[15px] leading-relaxed text-muted sm:mt-4 sm:text-base">
              {project.description || project.detail}
            </p>

            <dl className="mt-4 grid max-w-md grid-cols-2 gap-3 text-xs sm:mt-5">
              <div>
                <dt className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
                  Framework
                </dt>
                <dd className="mt-0.5 font-semibold text-body">
                  {project.framework || "—"}
                </dd>
              </div>
              <div>
                <dt className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
                  CMS
                </dt>
                <dd className="mt-0.5 font-semibold text-body">
                  {project.cms || "—"}
                </dd>
              </div>
            </dl>

            <div className="mt-4 flex flex-wrap gap-1.5">
              {tags.map((t) => (
                <span
                  key={t}
                  className="rounded-md border border-line bg-surface px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.06em] text-muted"
                >
                  {t}
                </span>
              ))}
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2">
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

          {/* Vertical index — different from tools’ horizontal dots */}
          {total > 1 ? (
            <nav
              className="order-3 hidden max-h-[min(56vh,26rem)] flex-col justify-center gap-1 overflow-y-auto lg:order-none lg:flex"
              aria-label="Projects in this demand"
            >
              {filtered.map((p, i) => (
                <button
                  key={p.slug}
                  type="button"
                  onClick={() => selectProject(i)}
                  className={`group flex max-w-[9rem] items-baseline gap-2 rounded-lg px-2 py-1.5 text-left transition-colors ${
                    i === active
                      ? "bg-brand/10 text-brand-ink"
                      : "text-muted hover:bg-surface hover:text-body"
                  }`}
                >
                  <span className="font-mono text-[10px] tabular-nums opacity-70">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <span className="truncate text-xs font-semibold leading-snug">
                    {p.name}
                  </span>
                </button>
              ))}
            </nav>
          ) : null}
        </div>

        {/* Mobile project picker */}
        {total > 1 ? (
          <div className="shell flex gap-1.5 overflow-x-auto pb-4 lg:hidden">
            {filtered.map((p, i) => (
              <button
                key={p.slug}
                type="button"
                onClick={() => selectProject(i)}
                className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${
                  i === active
                    ? "bg-brand text-white"
                    : "border border-line text-muted"
                }`}
              >
                {p.name}
              </button>
            ))}
          </div>
        ) : null}
      </div>
    </section>
  );
}

function DemandChip({
  active,
  label,
  onClick,
}: {
  active: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
        active
          ? "bg-brand text-white"
          : "border border-line bg-elev text-muted hover:border-brand/40 hover:text-body"
      }`}
    >
      {label}
    </button>
  );
}
