"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { BrandAdSlot } from "@/components/BrandAdSlot";

/** Side rails only when the page still has room for its content between them. */
const RAILS_QUERY = "(min-width: 1280px)";

/**
 * Pads <body> on `side` by the element's size so the fixed ad never covers
 * content. Keeps the largest size seen so the page doesn't jump as creatives rotate.
 */
function useReserveSpace(
    ref: React.RefObject<HTMLDivElement | null>,
    side: "left" | "right" | "bottom",
    active: boolean,
) {
    useEffect(() => {
        const el = ref.current;
        if (!active || !el) return;
        const body = document.body;
        const root = document.documentElement;
        const prop =
            side === "bottom"
                ? "paddingBottom"
                : side === "left"
                  ? "paddingLeft"
                  : "paddingRight";
        const prev = body.style[prop];
        let reserved = 0;
        const ro = new ResizeObserver(() => {
            const r = el.getBoundingClientRect();
            const size = Math.ceil(side === "bottom" ? r.height : r.width);
            if (size <= reserved) return;
            reserved = size;
            body.style[prop] = `${reserved}px`;
            if (side !== "bottom") {
                root.style.setProperty(`--gads-rail-${side}`, `${reserved}px`);
            }
        });
        ro.observe(el);
        return () => {
            ro.disconnect();
            body.style[prop] = prev;
            if (side !== "bottom") root.style.removeProperty(`--gads-rail-${side}`);
        };
    }, [ref, side, active]);
}

/**
 * Page ads: a docked bottom banner everywhere, plus left/right rails on wide
 * screens. Each reserves its own space, so ads never sit on top of content.
 */
export function PageAds({ hideOn = [] }: { hideOn?: string[] }) {
    const [mounted, setMounted] = useState(false);
    const [rails, setRails] = useState(false);
    const pathname = usePathname();
    const hidden = hideOn.includes(pathname);
    const bannerRef = useRef<HTMLDivElement>(null);
    const leftRef = useRef<HTMLDivElement>(null);
    const rightRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const mq = window.matchMedia(RAILS_QUERY);
        const apply = () => setRails(mq.matches);
        const t = window.setTimeout(() => {
            apply();
            setMounted(true);
        }, 0);
        mq.addEventListener("change", apply);
        return () => {
            window.clearTimeout(t);
            mq.removeEventListener("change", apply);
        };
    }, []);

    const show = mounted && !hidden;
    useReserveSpace(bannerRef, "bottom", show);
    useReserveSpace(leftRef, "left", show && rails);
    useReserveSpace(rightRef, "right", show && rails);

    if (!show) return null;

    return (
        <>
            {rails ? (
                <>
                    <div ref={leftRef} className="gads-pos gads-pos--rail gads-pos--rail-left">
                        <div className="gads-pos__inner">
                            <DelayedAd format="sky" delayMs={300} />
                        </div>
                    </div>
                    <div ref={rightRef} className="gads-pos gads-pos--rail gads-pos--rail-right">
                        <div className="gads-pos__inner">
                            <DelayedAd format="sky" delayMs={900} />
                        </div>
                    </div>
                </>
            ) : null}
            <div ref={bannerRef} className="gads-pos gads-pos--bottom">
                <div className="gads-pos__inner">
                    <DelayedAd format="banner" delayMs={0} />
                </div>
            </div>
        </>
    );
}

function DelayedAd({
    format,
    delayMs,
}: {
    format: "sky" | "banner";
    delayMs: number;
}) {
    const [show, setShow] = useState(delayMs <= 0);

    useEffect(() => {
        if (delayMs <= 0) return;
        const t = window.setTimeout(() => setShow(true), delayMs);
        return () => window.clearTimeout(t);
    }, [delayMs]);

    if (!show) return null;
    // Reserved space stays filled; creatives still rotate.
    return <BrandAdSlot format={format} allowEmpty={false} />;
}
