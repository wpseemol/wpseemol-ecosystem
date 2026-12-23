"use client";

import { usePathname } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { BrandAdSlot } from "@/components/BrandAdSlot";

type SlotPos =
    | "top-left"
    | "top-right"
    | "bottom-left"
    | "bottom-right"
    | "left-center"
    | "right-center"
    | "bottom";

type Side = "left" | "right";

const SIDE_POS: Record<Side, SlotPos[]> = {
    left: ["top-left", "left-center", "bottom-left"],
    right: ["top-right", "right-center", "bottom-right"],
};

/** Matches `.gads-pos__inner` width (16.25rem) plus its 0.75rem edge gap on both sides. */
const SIDE_AD_SPACE = 260 + 24;
const DESKTOP_QUERY = "(min-width: 1024px)";

function shuffle<T>(list: T[]): T[] {
    const a = [...list];
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j]!, a[i]!];
    }
    return a;
}

/**
 * Empty horizontal space left and right of the page content, measured from
 * the laid-out DOM. Full-bleed wrappers (≈ viewport wide) are not content.
 */
function measureGutters(): Record<Side, number> {
    const vw = document.documentElement.clientWidth;
    let left = vw;
    let right = vw;
    const walker = document.createTreeWalker(
        document.body,
        NodeFilter.SHOW_ELEMENT,
        {
            acceptNode: (node) =>
                (node as Element).closest(".gads-pos")
                    ? NodeFilter.FILTER_REJECT
                    : NodeFilter.FILTER_ACCEPT,
        },
    );
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        const r = (n as Element).getBoundingClientRect();
        if (r.width <= 1 || r.height <= 1) continue;
        if (r.right <= 0 || r.left >= vw) continue;
        if (r.width >= vw - 40) continue;
        left = Math.min(left, Math.max(0, r.left));
        right = Math.min(right, Math.max(0, vw - r.right));
    }
    return { left, right };
}

/**
 * Side ads only go where they fit beside the content; otherwise one bottom
 * banner, with matching page padding so it never covers anything.
 */
function pickSlots(): SlotPos[] {
    if (!window.matchMedia(DESKTOP_QUERY).matches) return ["bottom"];
    const gutters = measureGutters();
    const open = (["left", "right"] as Side[]).flatMap((side) =>
        gutters[side] >= SIDE_AD_SPACE ? SIDE_POS[side] : [],
    );
    if (open.length === 0) return ["bottom"];
    const count = 1 + Math.floor(Math.random() * 3); // 1, 2, or 3
    return shuffle(open).slice(0, count);
}

function formatFor(pos: SlotPos): "box" | "banner" {
    return pos === "bottom" ? "banner" : "box";
}

/**
 * Random multi-slot ads in the free space around the page: top/bottom/left/right
 * + centers when there is room, a bottom banner otherwise. Reshuffles over time.
 */
export function PageAds({ hideOn = [] }: { hideOn?: string[] }) {
    const [mounted, setMounted] = useState(false);
    const [slots, setSlots] = useState<SlotPos[]>([]);
    const [wave, setWave] = useState(0);
    const bannerRef = useRef<HTMLDivElement>(null);
    const pathname = usePathname();
    const hidden = hideOn.includes(pathname);

    useEffect(() => {
        // Let the new page lay out before measuring the free space.
        const t = window.setTimeout(() => {
            setSlots((prev) => {
                const next = pickSlots();
                return prev.join() === next.join() ? prev : next;
            });
            setMounted(true);
        }, 300);
        return () => window.clearTimeout(t);
    }, [pathname]);

    useEffect(() => {
        let resizeTimer = 0;
        const apply = () => {
            setSlots((prev) => {
                const next = pickSlots();
                return prev.join() === next.join() ? prev : next;
            });
        };

        const onResize = () => {
            window.clearTimeout(resizeTimer);
            resizeTimer = window.setTimeout(apply, 250);
        };
        window.addEventListener("resize", onResize);

        let timer = 0;
        const schedule = () => {
            // Reshuffle positions + count every ~18–40s
            timer = window.setTimeout(
                () => {
                    setSlots(pickSlots());
                    setWave((w) => w + 1);
                    schedule();
                },
                18000 + Math.floor(Math.random() * 22000),
            );
        };
        schedule();

        return () => {
            window.removeEventListener("resize", onResize);
            window.clearTimeout(resizeTimer);
            window.clearTimeout(timer);
        };
    }, []);

    const hasBanner = slots.includes("bottom");

    useEffect(() => {
        const el = bannerRef.current;
        if (hidden || !hasBanner || !el) return;
        const body = document.body;
        const prevPadding = body.style.paddingBottom;
        // Keep the tallest height seen so the page doesn't jump as creatives rotate.
        let reserved = 0;
        const ro = new ResizeObserver(() => {
            const h = Math.ceil(el.getBoundingClientRect().height);
            if (h <= reserved) return;
            reserved = h;
            body.style.paddingBottom = `${reserved}px`;
        });
        ro.observe(el);
        return () => {
            ro.disconnect();
            body.style.paddingBottom = prevPadding;
        };
    }, [hidden, hasBanner, mounted, wave]);

    const units = useMemo(() => {
        if (!mounted) return [];
        return slots.map((pos, i) => ({
            key: `${wave}-${pos}-${i}`,
            pos,
            format: formatFor(pos),
            // Stagger fill so blank gaps feel natural, then ads appear
            delayMs: i * (500 + ((wave * 37 + i * 211) % 600)),
        }));
    }, [mounted, slots, wave]);

    if (!mounted || hidden) return null;

    return (
        <>
            {units.map((u) => (
                <div
                    key={u.key}
                    ref={u.pos === "bottom" ? bannerRef : undefined}
                    className={`gads-pos gads-pos--${u.pos}`}
                >
                    <div className="gads-pos__inner">
                        <DelayedAd format={u.format} delayMs={u.delayMs} />
                    </div>
                </div>
            ))}
        </>
    );
}

function DelayedAd({
    format,
    delayMs,
}: {
    format: "box" | "banner";
    delayMs: number;
}) {
    const [show, setShow] = useState(delayMs <= 0);

    useEffect(() => {
        if (delayMs <= 0) return;
        const t = window.setTimeout(() => setShow(true), delayMs);
        return () => window.clearTimeout(t);
    }, [delayMs]);

    if (!show) return null;
    return <BrandAdSlot format={format} allowEmpty />;
}
