"use client";

import { useEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import site from "@/data/site.json";
import type { WorkingProject } from "@/lib/working-projects";
import FlairButton from "./FlairButton";
import { ArrowIcon, ArrowUpRightIcon, CheckIcon } from "./Icons";
import ScrambleText from "./ScrambleText";
import {
    BeeHoneycombIcon,
    FishRippleIcon,
    FreshCatchHookIcon,
    HoneyDropIcon,
    LeafFloatIcon,
} from "./ui/icons";

if (typeof window !== "undefined") {
    gsap.registerPlugin(ScrollTrigger);
}

/* ------------------------------------------------------------- marquee */

/**
 * Marquee whose speed and direction follow the scroll.
 *
 * It idles at a slow constant crawl, accelerates with scroll velocity, and
 * reverses when you scroll back up — so the strip reports what the page is
 * doing instead of looping obliviously. The skew is small on purpose; past a
 * couple of degrees it stops reading as momentum and starts reading as a bug.
 */
export function TechMarquee() {
    const trackRef = useRef<HTMLDivElement>(null);
    const names = site.stack.map((s) => s.name);
    const row = [...names, ...names];

    useEffect(() => {
        const track = trackRef.current;
        if (!track) return;

        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches)
            return;

        const ctx = gsap.context(() => {
            // xPercent -50 is exactly one copy of the doubled row, so the wrap is
            // seamless regardless of how wide the content ends up.
            const loop = gsap.to(track, {
                xPercent: -50,
                repeat: -1,
                duration: 26,
                ease: "none",
            });

            const skewTo = gsap.quickTo(track, "skewX", {
                duration: 0.6,
                ease: "power3.out",
            });

            ScrollTrigger.create({
                trigger: track,
                start: "top bottom",
                end: "bottom top",
                onUpdate: (self) => {
                    const v = self.getVelocity();
                    loop.timeScale(gsap.utils.clamp(-6, 6, 1 + v / 320));
                    skewTo(gsap.utils.clamp(-4, 4, v / 900));
                },
            });

            // Without this the strip stays skewed after the scroll stops.
            ScrollTrigger.addEventListener("scrollEnd", () => {
                skewTo(0);
                gsap.to(loop, {
                    timeScale: 1,
                    duration: 0.8,
                    ease: "power2.out",
                });
            });
        }, track);

        return () => ctx.revert();
    }, []);

    return (
        <div
            className="mask-fade-x relative overflow-hidden border-y py-5"
            aria-hidden="true"
        >
            <div
                ref={trackRef}
                className="flex w-max gap-10 pr-10 will-change-transform"
            >
                {row.map((n, i) => (
                    <span
                        key={`${n}-${i}`}
                        className="flex shrink-0 items-center gap-10 font-display text-lg font-semibold text-muted"
                    >
                        {n}
                        <span className="h-1.5 w-1.5 rounded-full bg-brand-500/60" />
                    </span>
                ))}
            </div>
        </div>
    );
}

/* ---------------------------------------------------------- stack bars */

export function StackBars() {
    const ref = useRef<HTMLUListElement>(null);

    useEffect(() => {
        const el = ref.current;
        if (!el) return;
        const bars = el.querySelectorAll<HTMLElement>("[data-fill]");
        const reduced = window.matchMedia(
            "(prefers-reduced-motion: reduce)",
        ).matches;

        const ctx = gsap.context(() => {
            bars.forEach((bar) => {
                const level = Number(bar.dataset.fill ?? 0);
                if (reduced) {
                    gsap.set(bar, { scaleX: level / 100 });
                    return;
                }
                // scaleX rather than width: width animates layout, transform doesn't.
                gsap.fromTo(
                    bar,
                    { scaleX: 0 },
                    {
                        scaleX: level / 100,
                        duration: 1.3,
                        ease: "expo.out",
                        scrollTrigger: {
                            trigger: bar,
                            start: "top 92%",
                            once: true,
                        },
                    },
                );
            });
        }, el);

        return () => ctx.revert();
    }, []);

    return (
        <ul ref={ref} className="grid gap-x-10 gap-y-5 sm:grid-cols-2">
            {site.stack.map((s) => (
                <li key={s.name}>
                    <div className="flex items-baseline justify-between gap-3">
                        <span className="text-sm font-semibold">{s.name}</span>
                        <span className="font-mono text-2xs text-muted">
                            {s.group}
                        </span>
                    </div>
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface">
                        <div
                            data-fill={s.level}
                            className="h-full w-full origin-left scale-x-0 rounded-full"
                            style={{ background: "var(--grad)" }}
                        />
                    </div>
                </li>
            ))}
        </ul>
    );
}

/* -------------------------------------------------------- service card */

type Service = (typeof site.services)[number];

const SERVICE_ACCENTS = [
    {
        Icon: HoneyDropIcon,
        glow: "rgb(245 185 66 / 0.28)",
        tint: "text-amber-500",
        halo: "from-amber-400/25 via-amber-300/10 to-transparent",
    },
    {
        Icon: FishRippleIcon,
        glow: "rgb(67 228 255 / 0.26)",
        tint: "text-accent-500",
        halo: "from-accent-400/25 via-brand-400/10 to-transparent",
    },
    {
        Icon: LeafFloatIcon,
        glow: "rgb(52 168 110 / 0.26)",
        tint: "text-emerald-500",
        halo: "from-emerald-400/25 via-emerald-300/10 to-transparent",
    },
    {
        Icon: BeeHoneycombIcon,
        glow: "rgb(245 185 66 / 0.22)",
        tint: "text-amber-600 dark:text-amber-400",
        halo: "from-amber-500/20 via-brand-400/10 to-transparent",
    },
] as const;

export function ServiceCard({
    service,
    index,
}: {
    service: Service;
    index: number;
}) {
    const accent = SERVICE_ACCENTS[index % SERVICE_ACCENTS.length];
    const AccentIcon = accent.Icon;

    return (
        <article
            id={service.slug}
            className="group card relative scroll-mt-28 overflow-hidden p-6 sm:p-7 transition duration-300 hover:-translate-y-0.5 hover:border-[color-mix(in_oklab,var(--brand-500)_40%,transparent)]"
        >
            <div
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-6 -left-4 opacity-10 transition-opacity duration-300 group-hover:opacity-20"
            >
                <AccentIcon width={88} height={88} className={accent.tint} />
            </div>

            <div className="relative flex items-start justify-between gap-4">
                <span className="font-mono text-2xs uppercase tracking-[0.18em] text-muted">
                    {String(index + 1).padStart(2, "0")}
                </span>
                <span
                    className="grid h-9 w-9 shrink-0 place-items-center rounded-[11px] bg-brand-600 text-white opacity-95 transition-transform duration-300 group-hover:scale-105"
                >
                    <AccentIcon width={18} height={18} className="text-white" />
                </span>
            </div>

            <h3 className="relative mt-5 text-xl sm:text-[1.35rem]">
                {service.title}
            </h3>
            <p className="relative mt-3 text-sm leading-relaxed text-muted">
                {service.summary}
            </p>

            <ul className="relative mt-5 space-y-2">
                {service.deliverables.slice(0, 4).map((d) => (
                    <li
                        key={d}
                        className="flex items-start gap-2.5 text-sm text-muted"
                    >
                        <CheckIcon
                            width={15}
                            height={15}
                            className="mt-0.5 shrink-0 text-brand-ink"
                        />
                        <span>{d}</span>
                    </li>
                ))}
            </ul>

            <div className="relative mt-6 flex flex-wrap gap-1.5 border-t pt-5">
                {service.stack.map((t) => (
                    <span key={t} className="chip">
                        {t}
                    </span>
                ))}
            </div>

            <div className="relative z-2 mt-6">
                <FlairButton
                    href={`/contact?service=${service.slug}`}
                    variant="ghost"
                    className="!px-4 !py-2 !text-sm"
                >
                    Enquire about this
                    <ArrowIcon width={15} height={15} />
                </FlairButton>
            </div>
        </article>
    );
}

/* -------------------------------------------------------- project card */

const LANG_COLOR: Record<string, string> = {
    PHP: "#8892BF",
    TypeScript: "#3178C6",
    JavaScript: "#F7DF1E",
    Liquid: "#7AB55C",
};

function projectYear(project: WorkingProject): string {
    const stamp = project.updated || project.created;
    const y = stamp.slice(0, 4);
    return /^\d{4}$/.test(y) ? y : "";
}

export function ProjectCard({ project }: { project: WorkingProject }) {
    const chips = project.technologies.slice(0, 6);
    const href = project.homepage || project.github;
    const live = Boolean(project.homepage);
    const coastal = /shop|liquid|php|laravel|shopify/i.test(
        `${project.language} ${project.cms} ${chips.join(" ")}`,
    );
    const year = projectYear(project);

    return (
        <article className="card group relative flex flex-col overflow-hidden p-6 sm:p-7 transition duration-300 hover:-translate-y-0.5 hover:border-[color-mix(in_oklab,var(--brand-500)_40%,transparent)]">
            <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-3 top-3 opacity-0 transition-opacity duration-300 group-hover:opacity-35"
            >
                {coastal ? (
                    <FishRippleIcon
                        width={56}
                        height={56}
                        className="text-accent-500"
                    />
                ) : (
                    <HoneyDropIcon
                        width={48}
                        height={48}
                        className="text-amber-500"
                    />
                )}
            </div>

            <div className="relative flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-2 font-mono text-2xs text-muted">
                    <span
                        className="h-2.5 w-2.5 rounded-full transition-transform duration-500 group-hover:scale-125"
                        style={{
                            background:
                                LANG_COLOR[project.language] ??
                                "var(--brand-400)",
                        }}
                    />
                    {project.language}
                </span>
                {year ? (
                    <span className="inline-flex items-center gap-2 font-mono text-2xs text-muted">
                        <FreshCatchHookIcon
                            width={14}
                            height={14}
                            className="opacity-0 transition-opacity duration-500 group-hover:opacity-60"
                        />
                        {year}
                    </span>
                ) : null}
            </div>

            <h3 className="relative mt-4 text-lg sm:text-xl">
                <a
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-inherit after:absolute after:inset-0 after:z-1 after:content-['']"
                >
                    <span className="relative z-2 transition-colors duration-300 group-hover:text-brand-ink">
                        {project.name}
                    </span>
                </a>
            </h3>
            <p className="relative mt-3 text-sm leading-relaxed text-muted">
                {project.description || project.detail}
            </p>

            <div className="relative mt-5 flex flex-wrap gap-1.5">
                {chips.map((t) => (
                    <span key={t} className="chip">
                        {t}
                    </span>
                ))}
            </div>

            <a
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className="relative z-2 mt-6 inline-flex items-center gap-1.5 border-t pt-5 text-sm font-semibold text-brand-ink transition-colors hover:text-accent-500"
            >
                {live ? "Open live site" : "View source on GitHub"}
                <ArrowUpRightIcon
                    width={15}
                    height={15}
                    className="transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                />
            </a>
        </article>
    );
}

/* ------------------------------------------------------------- process */

/**
 * The spine draws itself as you scroll and each marker lights when its step
 * arrives — the timeline reports reading progress rather than decorating it.
 */
export function ProcessList() {
    const ref = useRef<HTMLOListElement>(null);

    useEffect(() => {
        const el = ref.current;
        if (!el) return;
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
            gsap.set(el.querySelectorAll("[data-spine]"), { scaleY: 1 });
            gsap.set(el.querySelectorAll("[data-marker]"), { opacity: 1 });
            return;
        }

        const ctx = gsap.context(() => {
            gsap.to("[data-spine]", {
                scaleY: 1,
                ease: "none",
                scrollTrigger: {
                    trigger: el,
                    start: "top 78%",
                    end: "bottom 72%",
                    scrub: 0.5,
                },
            });

            gsap.utils
                .toArray<HTMLElement>("[data-marker]")
                .forEach((marker) => {
                    gsap.fromTo(
                        marker,
                        { opacity: 0.28, scale: 0.82 },
                        {
                            opacity: 1,
                            scale: 1,
                            duration: 0.5,
                            ease: "back.out(2)",
                            scrollTrigger: {
                                trigger: marker,
                                start: "top 82%",
                                once: true,
                            },
                        },
                    );
                });
        }, el);

        return () => ctx.revert();
    }, []);

    return (
        <ol ref={ref} className="relative pl-7">
            <span
                className="absolute inset-y-0 left-0 w-px bg-line"
                aria-hidden="true"
            />
            <span
                data-spine
                aria-hidden="true"
                className="absolute inset-y-0 left-0 w-px origin-top scale-y-0"
                style={{ background: "var(--grad)" }}
            />

            {site.process.map((step, i) => (
                <li key={step.step} className="relative pb-9 last:pb-0">
                    <span
                        data-marker
                        className="absolute -left-8.75 grid h-6 w-6 place-items-center rounded-full font-mono text-[10px] font-bold text-white"
                        style={{
                            background:
                                "linear-gradient(140deg, var(--brand-600), var(--accent-500))",
                        }}
                    >
                        {i + 1}
                    </span>
                    <span className="font-mono text-2xs uppercase tracking-[0.18em] text-muted">
                        {step.step}
                    </span>
                    <h3 className="mt-1.5 text-lg">{step.title}</h3>
                    <p className="mt-2 max-w-prose text-sm leading-relaxed text-muted">
                        {step.body}
                    </p>
                </li>
            ))}
        </ol>
    );
}

/* ----------------------------------------------------------------- FAQ */

export function Faq() {
    const [open, setOpen] = useState<number | null>(0);

    return (
        <div className="divide-y border-y">
            {site.faq.map((item, i) => {
                const isOpen = open === i;
                return (
                    <div key={item.q}>
                        <h3>
                            <button
                                type="button"
                                onClick={() => setOpen(isOpen ? null : i)}
                                aria-expanded={isOpen}
                                aria-controls={`faq-panel-${i}`}
                                className="flex w-full items-center justify-between gap-5 py-5 text-left"
                            >
                                <span className="font-display text-base font-bold sm:text-lg">
                                    {item.q}
                                </span>
                                <span
                                    aria-hidden
                                    className="grid h-7 w-7 shrink-0 place-items-center rounded-full border text-muted transition-transform duration-500"
                                    style={{
                                        transform: isOpen
                                            ? "rotate(45deg)"
                                            : "none",
                                        transitionTimingFunction:
                                            "var(--ease-fluid)",
                                    }}
                                >
                                    <svg
                                        viewBox="0 0 24 24"
                                        width="14"
                                        height="14"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="2.2"
                                        strokeLinecap="round"
                                    >
                                        <path d="M12 5v14M5 12h14" />
                                    </svg>
                                </span>
                            </button>
                        </h3>
                        <div
                            id={`faq-panel-${i}`}
                            className="grid transition-all duration-500"
                            style={{
                                gridTemplateRows: isOpen ? "1fr" : "0fr",
                                transitionTimingFunction: "var(--ease-fluid)",
                            }}
                        >
                            <div className="overflow-hidden">
                                <p className="max-w-prose pb-6 text-sm leading-relaxed text-muted">
                                    {item.a}
                                </p>
                            </div>
                        </div>
                    </div>
                );
            })}
        </div>
    );
}

/* --------------------------------------------------------------- CTA */

export function CtaBand() {
    return (
        <section className="shell">
            <div className="relative overflow-hidden rounded-card border p-8 text-center sm:p-14">
                <div
                    aria-hidden
                    className="absolute inset-0 opacity-16"
                    style={{ background: "var(--grad)" }}
                />
                <div className="relative">
                    <h2 className="text-[clamp(1.7rem,4vw,2.6rem)]">
                        <ScrambleText
                            text="Have a project in mind?"
                            duration={500}
                        />
                    </h2>
                    <p className="mx-auto mt-4 max-w-lg text-[15px] leading-relaxed text-muted">
                        New site, product MVP, or an app that needs to grow —
                        tell me what you need. I&apos;ll review your brief and
                        reply with clear next steps, scope, and timeline.
                    </p>
                    <div className="mt-8 flex flex-wrap justify-center gap-3">
                        <FlairButton href="/contact" variant="primary">
                            Start a project
                        </FlairButton>
                        <FlairButton
                            href={`mailto:${site.profile.email}`}
                            variant="ghost"
                        >
                            {site.profile.email}
                        </FlairButton>
                    </div>
                </div>
            </div>
        </section>
    );
}
