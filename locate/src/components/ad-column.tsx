"use client";

import { BrandAdSlot } from "@/components/BrandAdSlot";
import { useColumnAds } from "./content-ads";

/**
 * Right-hand ad column, sticky under the header. How many ads it shows comes
 * from the page's ad budget (`ContentAdSlots`); each ad swaps on its own
 * backend-set timer. The column's width stays reserved so the page never
 * shifts sideways.
 */
export function AdColumn() {
  const formats = useColumnAds();

  return (
    <aside
      aria-label="Sponsored"
      className="sticky top-20 hidden flex-col gap-3 lg:flex"
    >
      {formats.length > 0 ? (
        <p className="font-mono text-2xs uppercase tracking-[0.16em] text-muted">
          Sponsored
        </p>
      ) : null}
      {formats.map((format, i) => (
        <BrandAdSlot
          key={i}
          format={format}
          allowEmpty={false}
          closeMode="next"
          className="!max-w-none"
        />
      ))}
    </aside>
  );
}
