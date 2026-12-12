"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import site from "@/data/site.json";
import { SOCIAL_ICONS } from "./Icons";
import FlairButton from "./FlairButton";

if (typeof window !== "undefined") {
    gsap.registerPlugin(ScrollTrigger);
}

const NAV = [
    { href: "/", label: "Home" },
    { href: "/about", label: "About" },
    { href: "/services", label: "Services" },
    { href: "/projects", label: "Projects" },
    { href: "/contact", label: "Contact" },
];

/**
 * Adobe footer reveal:
 * - Black plate = z-1 (scrolls)
 * - `wpSeemol` = z-0, fixed to the viewport (ported to <body> so Lenis/GSAP
 *   transforms never drag it). Scroll opens a hole under the plate; scroll
 *   back covers it again. GSAP ScrollTrigger scrubs the rise.
 */
export default function Footer() {
    const p = site.profile;
    const year = new Date().getFullYear();
    const rootRef = useRef<HTMLElement>(null);
    const revealRef = useRef<HTMLDivElement>(null);
    const logoRef = useRef<HTMLDivElement>(null);
    const markRef = useRef<HTMLParagraphElement>(null);
    const [mounted, setMounted] = useState(false);

    useEffect(() => {
        setMounted(true);
    }, []);

    useEffect(() => {
        if (!mounted) return;
        const root = rootRef.current;
        const reveal = revealRef.current;
        const logo = logoRef.current;
        const mark = markRef.current;
        if (!root || !reveal || !logo || !mark) return;

        const reduce = window.matchMedia(
            "(prefers-reduced-motion: reduce)",
        ).matches;

        let band = 120;

        const TOP_GAP = 1; // px space above the wordmark under the plate

        const fitWidth = () => {
            const vw = window.innerWidth;
            const prevTransform = mark.style.transform;
            mark.style.width = "max-content";
            mark.style.letterSpacing = "4px";
            mark.style.transform = "none";
            mark.style.bottom = "0px";
            mark.style.fontSize = "200px";
            const measured = Math.max(1, mark.scrollWidth);
            // Side inset so the final "l" stays inside the viewport
            let size = Math.max(48, (200 * (vw - 12)) / measured);
            mark.style.fontSize = `${size}px`;
            mark.style.width = "";

            const range = document.createRange();
            range.selectNodeContents(mark);
            let ink = range.getBoundingClientRect();
            if (ink.width > vw - 4) {
                size *= (vw - 4) / ink.width;
                mark.style.fontSize = `${size}px`;
                ink = range.getBoundingClientRect();
            }

            // Glyph ink can hang below the layout box — lift the mark by that descent
            const box = mark.getBoundingClientRect();
            const descent = Math.max(0, ink.bottom - box.bottom);
            mark.style.bottom = `${Math.ceil(descent)}px`;

            // Full ink + 4px top gap — entire wpSeemol visible, no crop
            band = Math.max(96, Math.ceil(ink.height + TOP_GAP));
            logo.style.height = `${band}px`;
            logo.style.paddingTop = `${TOP_GAP}px`;
            reveal.style.height = `${band}px`;
            root.style.setProperty("--footer-logo-band", `${band}px`);
            mark.style.transform = prevTransform;
        };

        fitWidth();
        void document.fonts.ready.then(() => {
            fitWidth();
            ScrollTrigger.refresh();
        });

        const ro = new ResizeObserver(() => {
            fitWidth();
            ScrollTrigger.refresh();
        });
        ro.observe(root);
        ro.observe(mark);

        if (reduce) {
            gsap.set(mark, { y: 0, scale: 1, opacity: 1 });
            logo.style.opacity = "1";
            logo.style.visibility = "visible";
            return () => ro.disconnect();
        }

        // Pixel sink (not yPercent) so capital "S" isn't crushed while rising
        const sink = () => band * 0.4;
        gsap.set(mark, {
            y: sink(),
            scale: 0.96,
            opacity: 1,
            transformOrigin: "50% 100%",
        });
        logo.style.opacity = "0";
        logo.style.visibility = "hidden";

        const st = ScrollTrigger.create({
            trigger: reveal,
            start: "top bottom",
            end: "bottom bottom",
            scrub: true,
            onUpdate: (self) => {
                const p = self.progress;
                gsap.set(mark, {
                    y: (1 - p) * sink(),
                    scale: 0.96 + p * 0.04,
                    opacity: 1,
                });
                // Show as soon as the reveal hole opens
                const open = p > 0.02;
                logo.style.opacity = open ? "1" : "0";
                logo.style.visibility =
                    self.isActive || open ? "visible" : "hidden";
            },
            onEnter: () => {
                logo.style.visibility = "visible";
            },
            onLeaveBack: () => {
                logo.style.opacity = "0";
                logo.style.visibility = "hidden";
                gsap.set(mark, { y: sink(), scale: 0.96 });
            },
            onRefresh: (self) => {
                // Landing already at the bottom (or resize) — force final state
                if (self.progress > 0.02) {
                    logo.style.opacity = "1";
                    logo.style.visibility = "visible";
                    gsap.set(mark, {
                        y: (1 - self.progress) * sink(),
                        scale: 0.96 + self.progress * 0.04,
                        opacity: 1,
                    });
                }
            },
        });

        ScrollTrigger.refresh();

        return () => {
            ro.disconnect();
            st.kill();
        };
    }, [mounted]);

    const mark = (
        <div
            ref={logoRef}
            className="pointer-events-none fixed inset-x-0 bottom-0 z-0 box-border w-screen overflow-hidden bg-black select-none"
            style={{
                height: "var(--footer-logo-band, 22vw)",
                paddingTop: 4,
                visibility: "hidden",
                opacity: 0,
            }}
            aria-hidden
        >
            <p
                ref={markRef}
                className="absolute right-0 bottom-0 left-0 w-full whitespace-nowrap text-center font-display font-extrabold leading-none text-white will-change-transform"
                style={{ letterSpacing: "4px" }}
            >
                wpSeemol
            </p>
        </div>
    );

    return (
        <footer ref={rootRef} className="relative z-[1] mt-24 text-white">
            {/* z-1 plate — scrolls; covers the fixed mark until the reveal opens */}
            <div className="relative z-[1] bg-black">
                <div className="shell pt-16 pb-0 sm:pt-20">
                    <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4 lg:gap-8">
                        <div className="sm:col-span-2 lg:col-span-1">
                            <p className="font-display text-lg font-semibold tracking-tight">
                                wpseemol
                            </p>
                            <p className="mt-3 max-w-xs text-sm leading-relaxed text-white/55">
                                {p.name} — {p.role}. Remote from{" "}
                                {p.location.city}, {p.location.country}.
                            </p>
                            <div className="mt-5">
                                <FlairButton
                                    href="/contact"
                                    variant="stroke"
                                    flairColor="#ffffff"
                                    className="!border-white/80 !text-white hover:!text-black"
                                >
                                    Hire me
                                </FlairButton>
                            </div>
                        </div>

                        <nav aria-label="Footer pages">
                            <h2 className="text-sm font-semibold text-white">
                                Pages
                            </h2>
                            <ul className="mt-4 space-y-2.5">
                                {NAV.map((l) => (
                                    <li key={l.href}>
                                        <Link
                                            href={l.href}
                                            className="text-sm text-white/55 transition-colors hover:text-white"
                                        >
                                            {l.label}
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                        </nav>

                        <nav aria-label="Footer services">
                            <h2 className="text-sm font-semibold text-white">
                                What I build
                            </h2>
                            <ul className="mt-4 space-y-2.5">
                                {site.services.map((s) => (
                                    <li key={s.slug}>
                                        <Link
                                            href={`/services#${s.slug}`}
                                            className="text-sm text-white/55 transition-colors hover:text-white"
                                        >
                                            {s.stack[0]} development
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                        </nav>

                        <div>
                            <h2 className="text-sm font-semibold text-white">
                                Connect
                            </h2>
                            <ul className="mt-4 space-y-2.5">
                                <li>
                                    <a
                                        href={`mailto:${p.email}`}
                                        className="text-sm text-white/55 transition-colors hover:text-white"
                                    >
                                        {p.email}
                                    </a>
                                </li>
                                {site.socials
                                    .filter((s) => s.icon !== "mail")
                                    .map((s) => (
                                        <li key={s.name}>
                                            <a
                                                href={s.url}
                                                target="_blank"
                                                rel="noopener noreferrer me"
                                                className="text-sm text-white/55 transition-colors hover:text-white"
                                            >
                                                {s.name}
                                            </a>
                                        </li>
                                    ))}
                            </ul>
                        </div>
                    </div>

                    <div className="mt-12 border-t border-white/10 pt-8">
                        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-white/45">
                            Featured stack
                        </p>
                        <ul className="mt-4 flex flex-wrap gap-x-6 gap-y-3">
                            {[
                                "Next.js",
                                "React",
                                "Laravel",
                                "Node.js",
                                "Shopify",
                            ].map((name) => (
                                <li
                                    key={name}
                                    className="inline-flex items-center gap-2 text-sm text-white/70"
                                >
                                    <span className="grid h-7 w-7 place-items-center rounded border border-white/20 font-mono text-[10px] text-white/80">
                                        {name.slice(0, 2)}
                                    </span>
                                    {name}
                                </li>
                            ))}
                        </ul>
                    </div>

                    <div className="mt-10 flex flex-col gap-5 border-t border-white/10 pt-6 pb-3 lg:flex-row lg:items-center lg:justify-between">
                        <div className="flex flex-col gap-2 text-xs text-white/45 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-4">
                            <p>
                                © {year} {p.name}
                            </p>
                            <Link href="/about" className="hover:text-white">
                                About
                            </Link>
                            <Link href="/contact" className="hover:text-white">
                                Contact
                            </Link>
                            <a
                                href={site.socials[0]?.url}
                                className="hover:text-white"
                                target="_blank"
                                rel="noopener noreferrer"
                            >
                                GitHub
                            </a>
                        </div>

                        <div className="flex gap-2">
                            {site.socials.map((s) => {
                                const Icon = SOCIAL_ICONS[s.icon];
                                return (
                                    <a
                                        key={s.name}
                                        href={s.url}
                                        target={
                                            s.icon === "mail"
                                                ? undefined
                                                : "_blank"
                                        }
                                        rel={
                                            s.icon === "mail"
                                                ? undefined
                                                : "noopener noreferrer me"
                                        }
                                        aria-label={`${p.name} on ${s.name}`}
                                        className="grid h-9 w-9 place-items-center rounded-full border border-white/20 text-white/70 transition-colors hover:border-white/50 hover:text-white"
                                    >
                                        {Icon ? (
                                            <Icon width={15} height={15} />
                                        ) : null}
                                    </a>
                                );
                            })}
                        </div>
                    </div>
                </div>
            </div>

            {/* Transparent hole — shows the fixed mark's black bg (same as the plate) */}
            <div
                ref={revealRef}
                aria-hidden
                className="pointer-events-none relative z-0 bg-transparent"
                style={{ height: "var(--footer-logo-band, 22vw)" }}
            />

            {/* Portaled to <body> so no Lenis/GSAP ancestor can make it scroll */}
            {mounted ? createPortal(mark, document.body) : null}
        </footer>
    );
}
