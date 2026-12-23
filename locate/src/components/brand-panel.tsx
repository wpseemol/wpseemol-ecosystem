"use client";

import { BrandAdSlot } from "@/components/BrandAdSlot";

/** In-flow sponsored banner for phone / tablet layouts. */
export function BrandPanel() {
    return (
        <BrandAdSlot
            format="banner"
            allowEmpty={false}
            closeMode="next"
            className="max-w-none!"
        />
    );
}
