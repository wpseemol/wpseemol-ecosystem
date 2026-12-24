"use client";

import { BrandAdSlot } from "@/components/BrandAdSlot";

/** Right ad column (reference layout: 320px wide, stacked 300×250 units). Wide screens only. */
export function AdSidebar() {
  return (
    <aside
      aria-label="Sponsored"
      className="pp-ads hidden w-80 shrink-0 flex-col items-center gap-2.5 overflow-hidden border-l border-line bg-pp-app px-2.5 pt-2.5 xl:flex"
    >
      {[0, 1, 2, 3].map((i) => (
        <BrandAdSlot key={i} format="box" allowEmpty={false} closeMode="next" className="w-full" />
      ))}
    </aside>
  );
}
