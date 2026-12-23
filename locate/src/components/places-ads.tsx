"use client";

import { Fragment, useEffect, useState, type ReactNode } from "react";
import { BrandAdSlot } from "@/components/BrandAdSlot";

type InlineFormat = "banner" | "responsive" | "box";

/** Phones get stacked formats; the wide row banner only from `sm` up. */
function pickFormat(pool: InlineFormat[]): InlineFormat {
    const wide = window.matchMedia("(min-width: 640px)").matches;
    const usable = wide ? pool : pool.filter((f) => f !== "banner");
    const list = usable.length ? usable : ["responsive" as const];
    return list[Math.floor(Math.random() * list.length)]!;
}

/**
 * One sponsored unit that sits in the page flow like a card. Format is picked
 * at random per visit; when closed or between creatives it collapses — no
 * reserved empty box.
 */
export function InlineAd({
    pool = ["banner", "responsive", "box"],
    className = "",
}: {
    pool?: InlineFormat[];
    className?: string;
}) {
    const [format, setFormat] = useState<InlineFormat | null>(null);

    useEffect(() => {
        const t = window.setTimeout(() => setFormat(pickFormat(pool)), 0);
        return () => window.clearTimeout(t);
        // Pick once per mount so the layout doesn't jump while reading.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    if (!format) return null;
    return (
        <div className={`flex justify-center ${className}`}>
            <BrandAdSlot
                format={format}
                allowEmpty={false}
                closeMode="hide"
                className={format === "box" ? "" : "!max-w-none w-full"}
            />
        </div>
    );
}

/** Slim banner under the page header (both tabs). */
export function PlacesTopAd() {
    return <InlineAd pool={["banner", "responsive"]} />;
}

/**
 * Renders list items with a full-width sponsored row after every `every`
 * items (never after the last one, never more than `max`).
 */
export function WithFeedAds<T>({
    items,
    every = 4,
    max = 3,
    getKey,
    render,
}: {
    items: T[];
    every?: number;
    max?: number;
    getKey: (item: T) => string;
    render: (item: T, index: number) => ReactNode;
}) {
    return (
        <>
            {items.map((item, i) => {
                const n = i + 1;
                const showAd = n % every === 0 && n < items.length && n / every <= max;
                return (
                    <Fragment key={getKey(item)}>
                        {render(item, i)}
                        {showAd ? (
                            <li className="list-none lg:col-span-2">
                                <InlineAd />
                            </li>
                        ) : null}
                    </Fragment>
                );
            })}
        </>
    );
}
