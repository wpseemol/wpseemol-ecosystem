"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { introDone } from "@/lib/intro";

if (typeof window !== "undefined") {
    gsap.registerPlugin(ScrollTrigger);
}

/**
 * The site's structural device: each section announces itself as an API
 * endpoint. It's not decoration — the verb encodes what the section does
 * (GET = here's information, POST = here's where you send something).
 */
export function RouteLabel({
    verb = "GET",
    path,
    className = "",
}: {
    verb?: "GET" | "POST" | "PATCH";
    path: string;
    className?: string;
}) {
    return (
        <span className={`route-label ${className}`}>
            <span className="verb">{verb}</span>
            <span>{path}</span>
        </span>
    );
}

export function SectionHead({
    verb,
    path,
    title,
    lede,
    align = "left",
    as: Heading = "h2",
}: {
    verb?: "GET" | "POST" | "PATCH";
    path: string;
    title: ReactNode;
    lede?: ReactNode;
    align?: "left" | "center";
    /** Heading level. Pass "h1" on the first SectionHead of a page — every
     *  page needs exactly one h1 and inner pages were shipping with none. */
    as?: "h1" | "h2";
}) {
    return (
        <div
            className={
                align === "center"
                    ? "mx-auto max-w-2xl text-center"
                    : "max-w-2xl"
            }
        >
            <RouteLabel verb={verb} path={path} />
            <Heading className="mt-4 text-[clamp(1.9rem,4.4vw,3.05rem)]">
                {title}
            </Heading>
            {lede ? (
                <p
                    data-speakable
                    className="mt-4 text-[15px] leading-relaxed text-muted sm:text-base"
                >
                    {lede}
                </p>
            ) : null}
        </div>
    );
}

/**
 * Counts up once when in view. Initial HTML / SSR renders the real final
 * value so crawlers and no-JS never see "0+". Client animation may briefly
 * recount from 0 when motion is allowed; a failsafe always restores `value`.
 */
export function StatCounter({
    value,
    suffix = "",
    label,
}: {
    value: number;
    suffix?: string;
    label: string;
}) {
    const ref = useRef<HTMLSpanElement>(null);
    // Real value first — never ship a permanent 0 to HTML or failed animation.
    const [shown, setShown] = useState(value);

    useEffect(() => {
        const el = ref.current;
        if (!el) return;

        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
            setShown(value);
            return;
        }

        let started = false;
        let tween: gsap.core.Tween | undefined;
        let st: ScrollTrigger | undefined;
        let cancelled = false;

        const finish = () => setShown(value);

        const run = () => {
            if (started || cancelled) return;
            started = true;
            const obj = { n: 0 };
            setShown(0);
            tween = gsap.to(obj, {
                n: value,
                duration: 1.45,
                ease: "power2.out",
                onUpdate: () => setShown(Math.round(obj.n)),
                onComplete: finish,
            });
        };

        const arm = () => {
            if (cancelled) return;
            st = ScrollTrigger.create({
                trigger: el,
                start: "top 95%",
                once: true,
                onEnter: run,
            });

            // Hero stats are often already in the viewport — onEnter alone can miss.
            const rect = el.getBoundingClientRect();
            if (rect.top < window.innerHeight * 0.95 && rect.bottom > 0) {
                run();
            }

            ScrollTrigger.refresh();
        };

        // Wait for intro curtain so the trigger isn't measured while hidden.
        void introDone.then(arm);

        const failsafe = window.setTimeout(() => {
            if (!started) finish();
            else finish();
        }, 4500);

        return () => {
            cancelled = true;
            window.clearTimeout(failsafe);
            tween?.kill();
            st?.kill();
        };
    }, [value]);

    return (
        <div className="min-w-0">
            <span
                ref={ref}
                className="block font-display text-[clamp(2rem,5vw,2.9rem)] font-extrabold leading-none tabular-nums grad-text"
            >
                {shown}
                {suffix}
            </span>
            {/* Three of these sit in a ~100px column on a phone, and "Happy clients"
          is the one that does not fit. Drop a point and tighten the tracking
          below sm rather than letting it run past the grid. */}
            <span className="mt-2 block font-mono text-[10px] uppercase tracking-widest text-muted sm:text-2xs sm:tracking-[0.14em]">
                {label}
            </span>
        </div>
    );
}
