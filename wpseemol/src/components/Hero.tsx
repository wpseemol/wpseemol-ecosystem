"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import site from "@/data/site.json";
import { asset } from "@/lib/asset";
import { LoadIn, MaskReveal, SplitReveal } from "./Reveal";
import { StatCounter } from "./Section";
import FlairButton from "./FlairButton";
import { ArrowIcon, ArrowUpRightIcon } from "./Icons";
import ScrambleText from "./ScrambleText";
import HeroRainAtmosphere from "./parallax/HeroRainAtmosphere";
import HeroConsole from "./HeroConsole";

if (typeof window !== "undefined") {
    gsap.registerPlugin(ScrollTrigger);
}

export default function Hero() {
    const p = site.profile;
    const portraitRef = useRef<HTMLDivElement>(null);
    const visualRef = useRef<HTMLDivElement>(null);

    // Portrait drifts up faster than the page, the classic depth cue.
    useEffect(() => {
        const el = portraitRef.current;
        if (!el) return;
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches)
            return;

        const ctx = gsap.context(() => {
            gsap.to(el, {
                yPercent: -18,
                ease: "none",
                scrollTrigger: {
                    trigger: el,
                    start: "top bottom",
                    end: "bottom top",
                    scrub: 0.8,
                },
            });
        }, el);

        return () => ctx.revert();
    }, []);

    // Mouse-move tilt on the whole visual column (portrait + code card).
    useEffect(() => {
        const el = visualRef.current;
        if (!el) return;
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches)
            return;
        if (window.matchMedia("(hover: none)").matches) return;

        const rotX = gsap.quickTo(el, "rotateX", {
            duration: 0.55,
            ease: "power3.out",
        });
        const rotY = gsap.quickTo(el, "rotateY", {
            duration: 0.55,
            ease: "power3.out",
        });

        const onMove = (e: PointerEvent) => {
            const r = el.getBoundingClientRect();
            rotY(((e.clientX - r.left) / r.width - 0.5) * 7);
            rotX(-((e.clientY - r.top) / r.height - 0.5) * 7);
        };
        const onLeave = () => {
            rotX(0);
            rotY(0);
        };

        el.addEventListener("pointermove", onMove);
        el.addEventListener("pointerleave", onLeave);
        return () => {
            el.removeEventListener("pointermove", onMove);
            el.removeEventListener("pointerleave", onLeave);
        };
    }, []);

    return (
        <section
            className="relative isolate min-h-svh overflow-hidden bg-ink pt-32 pb-16 sm:pt-40 sm:pb-20"
            aria-labelledby="hero-heading"
        >
            {/* Opaque plate — hides global sky / glyph field; rain is the only atmosphere */}
            <HeroRainAtmosphere />
            <div className="shell relative z-10">
                <div className="grid items-center gap-12 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16">
                    {/* ---------------------------------------------- copy column */}
                    <div>
                        <LoadIn>
                            <span className="inline-flex items-center gap-2.5 rounded-full border bg-elev px-3.5 py-1.5 font-mono text-2xs uppercase tracking-[0.14em] text-muted">
                                <span className="relative flex h-2 w-2">
                                    <span className="absolute inline-flex h-full w-full animate-pulse-dot rounded-full bg-signal" />
                                    <span className="relative inline-flex h-2 w-2 rounded-full bg-signal" />
                                </span>
                                {p.availability}
                            </span>
                        </LoadIn>

                        <h1
                            id="hero-heading"
                            className="mt-6 text-[clamp(2.6rem,7.4vw,4.6rem)] leading-[0.98]"
                        >
                            <span className="mb-4 block font-mono text-sm font-normal tracking-normal text-muted sm:text-[15px]">
                                Seemol Chakroborti · সীমল চক্রবর্তী (wpseemol)
                            </span>{" "}
                            <SplitReveal
                                as="span"
                                className="block"
                                type="words"
                                onLoad
                                delay={0.1}
                            >
                                <ScrambleText text="Full-stack web" />
                            </SplitReveal>{" "}

                            <MaskReveal
                                as="span"
                                className="grad-text block"
                                onLoad
                                delay={0.26}
                            >
                                <ScrambleText
                                    text="developer"
                                    duration={700}
                                />
                            </MaskReveal>
                        </h1>

                        <LoadIn delay={0.42}>
                            <p className="mt-4 font-mono text-sm text-muted sm:text-[15px]">
                                React <span className="opacity-40">·</span>{" "}
                                Next.js <span className="opacity-40">·</span>{" "}
                                Laravel <span className="opacity-40">·</span>{" "}
                                Node.js <span className="opacity-40">·</span>{" "}
                                Shopify
                            </p>
                        </LoadIn>

                        <SplitReveal
                            as="p"
                            className="mt-6 max-w-xl text-[15px] leading-relaxed text-muted sm:text-[17px]"
                            onLoad
                            delay={0.5}
                        >
                            I&apos;m Seemol Chakroborti (সীমল চক্রবর্তী / wpseemol) — I build
                            modern websites, scalable backends, e-commerce
                            platforms, and custom web apps that help businesses
                            ship faster and stay maintainable.
                        </SplitReveal>

                        <LoadIn
                            className="mt-8 flex flex-wrap gap-3"
                            delay={0.62}
                            stagger={0.08}
                        >
                            <FlairButton href="/contact" variant="primary">
                                Hire me <ArrowIcon width={17} height={17} />
                            </FlairButton>
                            <FlairButton href="/projects" variant="ghost">
                                Explore my projects{" "}
                                <ArrowUpRightIcon width={16} height={16} />
                            </FlairButton>
                            <FlairButton href="/tools" variant="ghost">
                                Games &amp; tools{" "}
                                <ArrowUpRightIcon width={16} height={16} />
                            </FlairButton>
                        </LoadIn>

                        <LoadIn delay={0.78}>
                            {/* Tells people the background is a thing they can touch. */}
                            <p className="mt-6 font-mono text-2xs text-muted/70">
                                <span className="text-brand-ink">{"//"}</span>{" "}
                                01 10
                            </p>
                        </LoadIn>

                        <LoadIn
                            className="mt-10 grid max-w-md grid-cols-3 gap-x-4 gap-y-6 border-t pt-8 sm:gap-x-6"
                            delay={0.86}
                            stagger={0.09}
                        >
                            {site.stats.map((s) => (
                                <StatCounter
                                    key={s.label}
                                    value={s.value}
                                    suffix={s.suffix}
                                    label={s.label}
                                />
                            ))}
                        </LoadIn>
                    </div>

                    {/* ---------------------------------------------- visual column */}
                    <LoadIn className="relative" delay={0.3}>
                        <div
                            ref={visualRef}
                            className="relative mx-auto w-full min-w-0 max-w-md will-change-transform"
                            style={{
                                transformStyle: "preserve-3d",
                                perspective: 1000,
                            }}
                        >
                            <div
                                ref={portraitRef}
                                className="relative ml-auto w-[62%]"
                            >
                                <div className="relative overflow-hidden rounded-[22px] border border-line bg-elev">
                                    <Image
                                        src={asset(p.portraitMono)}
                                        alt={p.portraitMonoAlt}
                                        width={520}
                                        height={520}
                                        priority
                                        sizes="(max-width: 1024px) 45vw, 300px"
                                        className="h-auto w-full object-cover"
                                    />
                                </div>
                            </div>

                            <div className="relative -mt-16 w-[86%] min-w-0 max-w-full overflow-hidden sm:-mt-20">
                                <HeroConsole />
                            </div>
                        </div>
                    </LoadIn>
                </div>
            </div>
        </section>
    );
}
