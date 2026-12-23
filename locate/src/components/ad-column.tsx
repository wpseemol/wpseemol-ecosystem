"use client";

import { useEffect, useState } from "react";
import { BrandAdSlot } from "@/components/BrandAdSlot";

type ColumnFormat = "box" | "responsive" | "banner";
type ColumnSlot = { id: string; format: ColumnFormat };

const FORMATS: ColumnFormat[] = ["box", "responsive", "box", "banner"];
const MAX_ADS = 5;

function AdLabel() {
    return (
        <p className="font-mono text-2xs uppercase tracking-[0.16em] text-muted">
            Sponsored
        </p>
    );
}

/** Reserved leaderboard slot above the tool (desktop only — phones keep the tool first). */
export function TopAdBanner() {
    return (
        <div className="hidden min-h-[6.5rem] flex-col items-center justify-center gap-1.5 rounded-card border border-dashed border-line bg-surface/50 p-2 lg:flex">
            <BrandAdSlot
                format="banner"
                allowEmpty={false}
                closeMode="next"
                className="!max-w-none"
            />
        </div>
    );
}

/** A random 0–5 mixed-format lineup. Each slot gets a fresh id so it picks a new ad. */
function rollSlots(wave: number): ColumnSlot[] {
    const count = Math.floor(Math.random() * (MAX_ADS + 1)); // 0, 1, 2, 3, 4 or 5
    return Array.from({ length: count }, (_, i) => ({
        id: `${wave}-${i}`,
        format: FORMATS[Math.floor(Math.random() * FORMATS.length)]!,
    }));
}

/**
 * Right-hand ad column, sticky under the header. The number of ads changes at
 * random (0–5) every 15–35s; the column's width stays reserved so the page
 * never shifts sideways.
 */
export function AdColumn() {
    const [slots, setSlots] = useState<ColumnSlot[]>([]);

    useEffect(() => {
        let wave = 0;
        let timer = 0;
        const next = () => {
            wave += 1;
            setSlots(rollSlots(wave));
            timer = window.setTimeout(next, 15000 + Math.floor(Math.random() * 20000));
        };
        timer = window.setTimeout(next, 0);
        return () => window.clearTimeout(timer);
    }, []);

    return (
        <aside
            aria-label="Sponsored"
            className="sticky top-20 hidden flex-col gap-3 lg:flex"
        >
            {slots.length > 0 ? <AdLabel /> : null}
            {slots.map((s) => (
                <BrandAdSlot
                    key={s.id}
                    format={s.format}
                    allowEmpty={false}
                    closeMode="next"
                    className="!max-w-none"
                />
            ))}
        </aside>
    );
}
