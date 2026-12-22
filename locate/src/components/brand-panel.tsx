"use client";

import { BrandAdSlot } from "@/components/BrandAdSlot";

export function BrandPanel({ compact = false }: { compact?: boolean }) {
    if (compact) {
        return <BrandAdSlot format="banner" allowEmpty className="!max-w-none" />;
    }

    return (
        <aside className="space-y-3" aria-label="Sponsored">
            <BrandAdSlot format="box" allowEmpty className="!max-w-none" />
            <BrandAdSlot format="box" allowEmpty className="!max-w-none" />
        </aside>
    );
}
