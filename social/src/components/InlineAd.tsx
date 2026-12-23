"use client";

import { Fragment, useEffect, useState, type ReactNode } from "react";
import { BrandAdSlot } from "@/components/BrandAdSlot";

export type InlineAdFormat = "banner" | "responsive" | "box";

/** Phones get stacked formats; the wide row banner only from `sm` up. */
function pickFormat(pool: InlineAdFormat[]): InlineAdFormat {
  const wide = window.matchMedia("(min-width: 640px)").matches;
  const usable = wide ? pool : pool.filter((f) => f !== "banner");
  const list = usable.length ? usable : ["responsive" as const];
  return list[Math.floor(Math.random() * list.length)]!;
}

/**
 * One sponsored unit that sits in the page flow like a card. Format is picked
 * at random per visit from `pool`; when closed it collapses — no reserved
 * empty box, no ad-only columns.
 */
export function InlineAd({
  pool = ["banner", "responsive", "box"],
  className = "",
}: {
  pool?: InlineAdFormat[];
  className?: string;
}) {
  const [format, setFormat] = useState<InlineAdFormat | null>(null);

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

/**
 * Renders list items with a sponsored row after every `every` items (never
 * after the last one, never more than `max`). `wrapAd` lets lists put the ad
 * in their own element (e.g. an `<li>` spanning the grid).
 */
export function WithFeedAds<T>({
  items,
  every = 4,
  max = 3,
  getKey,
  render,
  wrapAd = (ad) => ad,
}: {
  items: T[];
  every?: number;
  max?: number;
  getKey: (item: T) => string;
  render: (item: T, index: number) => ReactNode;
  wrapAd?: (ad: ReactNode) => ReactNode;
}) {
  return (
    <>
      {items.map((item, i) => {
        const n = i + 1;
        const showAd = n % every === 0 && n < items.length && n / every <= max;
        return (
          <Fragment key={getKey(item)}>
            {render(item, i)}
            {showAd ? wrapAd(<InlineAd />) : null}
          </Fragment>
        );
      })}
    </>
  );
}
