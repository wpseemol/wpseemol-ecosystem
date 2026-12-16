"use client";

import { wpseemolHostLabel, wpseemolSiteUrl } from "@/lib/site";

type AdItem = {
    headline: string;
    description: string;
    displayUrl: string;
    href: string;
};

function AdLabel() {
    return (
        <span className="inline-flex items-center rounded-[3px] border border-[#1a73e8]/50 bg-transparent px-1 py-px font-sans text-2xs font-medium leading-none text-[#1a73e8] dark:border-brand-300/60 dark:text-brand-300">
            Ad
        </span>
    );
}

function SponsoredAd({ ad }: { ad: AdItem }) {
    return (
        <a
            href={ad.href}
            target="_blank"
            rel="noopener noreferrer sponsored"
            className="block rounded-xl border border-line bg-surface p-3 transition-colors active:bg-elev sm:p-3.5"
        >
            <div className="flex items-center gap-2">
                <AdLabel />
                <span className="truncate text-[12px] text-muted">
                    {ad.displayUrl}
                </span>
            </div>
            <p className="mt-1.5 text-[15px] font-medium leading-snug text-[#1a0dab] dark:text-brand-300 sm:text-[16px]">
                {ad.headline}
            </p>
            <p className="mt-1 text-[13px] leading-snug text-muted">
                {ad.description}
            </p>
        </a>
    );
}

function DisplayAdSlot({
    sizeLabel,
    compact,
}: {
    sizeLabel: string;
    compact?: boolean;
}) {
    return (
        <div
            className={`flex flex-col items-center justify-center rounded-xl border border-dashed border-line bg-surface text-center ${compact ? "min-h-18 px-3 py-3" : "min-h-30 px-4 py-5"}`}
            role="complementary"
            aria-label="Advertisement"
        >
            <div className="flex items-center gap-2">
                <AdLabel />
                <span className="font-mono text-2xs uppercase tracking-[0.14em] text-muted">
                    Advertisement
                </span>
            </div>
            <p className="mt-1.5 text-[13px] text-muted">
                Your ad can run here
            </p>
            <p className="mt-0.5 font-mono text-2xs text-muted/80">
                {sizeLabel}
            </p>
        </div>
    );
}

export function BrandPanel({ compact = false }: { compact?: boolean }) {
    const href = wpseemolSiteUrl();
    const host = wpseemolHostLabel();
    const ad: AdItem = {
        headline: `${host} — tools & portfolio`,
        description:
            "Developer site, free tools, and projects by Seemol Chakroborti.",
        displayUrl: host,
        href,
    };

    return (
        <aside className="space-y-2.5 sm:space-y-3" aria-label="Sponsored">
            <div className="flex items-center justify-between gap-2 px-0.5">
                <p className="font-mono text-2xs uppercase tracking-[0.16em] text-muted">
                    Sponsored
                </p>
                <span className="text-2xs text-muted">Supports this tool</span>
            </div>

            <SponsoredAd ad={ad} />

            <DisplayAdSlot
                compact={compact}
                sizeLabel={compact ? "Mobile banner" : "Sidebar · 300×250"}
            />

            {!compact ? <DisplayAdSlot sizeLabel="Sidebar · 300×250" /> : null}
        </aside>
    );
}
