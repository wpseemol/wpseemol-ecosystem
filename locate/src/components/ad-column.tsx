"use client";

import { BrandAdSlot } from "@/components/BrandAdSlot";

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

/** Right-hand ad column: mixed formats stacked in reserved space, sticky under the header. */
export function AdColumn() {
    return (
        <aside
            aria-label="Sponsored"
            className="sticky top-20 hidden flex-col gap-3 lg:flex"
        >
            <AdLabel />
            <BrandAdSlot
                format="box"
                allowEmpty={false}
                closeMode="next"
                className="!max-w-none"
            />
            <BrandAdSlot
                format="responsive"
                allowEmpty={false}
                closeMode="next"
                className="!max-w-none"
            />
            <BrandAdSlot
                format="box"
                allowEmpty={false}
                closeMode="next"
                className="!max-w-none"
            />
        </aside>
    );
}
