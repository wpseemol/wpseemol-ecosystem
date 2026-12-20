"use client";

import { useEffect, useMemo, useState } from "react";
import { BrandAdSlot } from "@/components/BrandAdSlot";

type SlotPos =
    | "top-left"
    | "top-right"
    | "bottom-left"
    | "bottom-right"
    | "left-center"
    | "right-center"
    | "bottom";

const DESKTOP_POS: SlotPos[] = [
    "top-left",
    "top-right",
    "bottom-left",
    "bottom-right",
    "left-center",
    "right-center",
];

function shuffle<T>(list: T[]): T[] {
    const a = [...list];
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j]!, a[i]!];
    }
    return a;
}

/** Pick 1–3 distinct desktop placements (or bottom banner on small screens). */
function pickSlots(isMobile: boolean): SlotPos[] {
    if (isMobile) return ["bottom"];
    const count = 1 + Math.floor(Math.random() * 3); // 1, 2, or 3
    return shuffle(DESKTOP_POS).slice(0, count);
}

function wrapClass(pos: SlotPos): string {
    switch (pos) {
        case "top-left":
            return "pointer-events-none fixed top-[4.75rem] left-3 z-20 hidden lg:block";
        case "top-right":
            return "pointer-events-none fixed top-[4.75rem] right-3 z-20 hidden lg:block";
        case "bottom-left":
            return "pointer-events-none fixed bottom-3 left-3 z-20 hidden lg:block";
        case "bottom-right":
            return "pointer-events-none fixed bottom-3 right-3 z-20 hidden lg:block";
        case "left-center":
            return "pointer-events-none fixed top-1/2 left-3 z-20 hidden -translate-y-1/2 lg:block";
        case "right-center":
            return "pointer-events-none fixed top-1/2 right-3 z-20 hidden -translate-y-1/2 lg:block";
        case "bottom":
            return "pointer-events-none fixed inset-x-0 bottom-0 z-20 px-3 pb-[max(0.65rem,env(safe-area-inset-bottom))] lg:hidden";
    }
}

function formatFor(pos: SlotPos): "box" | "banner" {
    return pos === "bottom" ? "banner" : "box";
}

/**
 * Random multi-slot ads: top/bottom/left/right + centers.
 * Shows 1–3 ads at once on desktop; reshuffles placements over time.
 */
export function PageAds() {
    const [mounted, setMounted] = useState(false);
    const [slots, setSlots] = useState<SlotPos[]>(["right-center"]);
    const [wave, setWave] = useState(0);

    useEffect(() => {
        const mq = window.matchMedia("(max-width: 1023px)");
        const apply = () => {
            setSlots(pickSlots(mq.matches));
            setMounted(true);
        };
        apply();
        mq.addEventListener("change", apply);

        let timer = 0;
        const schedule = () => {
            // Reshuffle positions + count every ~18–40s
            timer = window.setTimeout(
                () => {
                    setSlots(pickSlots(mq.matches));
                    setWave((w) => w + 1);
                    schedule();
                },
                18000 + Math.floor(Math.random() * 22000),
            );
        };
        schedule();

        return () => {
            mq.removeEventListener("change", apply);
            window.clearTimeout(timer);
        };
    }, []);

    const units = useMemo(() => {
        if (!mounted) return [];
        return slots.map((pos, i) => ({
            key: `${wave}-${pos}-${i}`,
            pos,
            format: formatFor(pos),
            // Stagger fill so blank gaps feel natural, then ads appear
            delayMs: i * (400 + Math.floor(Math.random() * 700)),
        }));
    }, [mounted, slots, wave]);

    if (!mounted) return null;

    return (
        <>
            {units.map((u) => (
                <div key={u.key} className={wrapClass(u.pos)}>
                    <div
                        className={`pointer-events-auto ${
                            u.pos === "bottom"
                                ? "mx-auto max-w-md"
                                : "w-65 max-w-70"
                        }`}
                    >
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
        if (delayMs <= 0) {
            setShow(true);
            return;
        }
        setShow(false);
        const t = window.setTimeout(() => setShow(true), delayMs);
        return () => window.clearTimeout(t);
    }, [delayMs]);

    if (!show) return null;
    return <BrandAdSlot format={format} allowEmpty />;
}
