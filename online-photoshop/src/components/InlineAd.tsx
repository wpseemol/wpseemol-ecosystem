"use client";

import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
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
    <div className={className ? `gads-inline ${className}` : "gads-inline"}>
      <BrandAdSlot format={format} allowEmpty={false} closeMode="hide" />
    </div>
  );
}

/** Narrowest card a row ad may shrink to (px). */
const ROW_CARD_MIN = 220;

/**
 * A sponsored spot that is 1 ad (usually a wide banner) or a row of 2–`max`
 * different cards side by side. `count` comes from the page's ad budget;
 * without it the count is random. Always capped by how many cards fit the
 * width. A closed card collapses and its neighbours widen.
 */
export function InlineAdRow({
  count: wanted,
  max = 4,
  className = "",
}: {
  count?: number;
  max?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [count, setCount] = useState(0);

  useEffect(() => {
    const t = window.setTimeout(() => {
      const width = ref.current?.getBoundingClientRect().width ?? 0;
      const fit = Math.max(1, Math.min(max, Math.floor(width / ROW_CARD_MIN)));
      setCount(
        wanted
          ? Math.max(1, Math.min(wanted, fit))
          : 1 + Math.floor(Math.random() * fit),
      );
    }, 0);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (count === 1)
    return (
      <InlineAd pool={["banner", "banner", "responsive"]} className={className} />
    );
  return (
    <div
      ref={ref}
      className={className ? `gads-row ${className}` : "gads-row"}
      data-count={count || undefined}
    >
      {Array.from({ length: count }, (_, i) => (
        <BrandAdSlot
          key={i}
          format={i % 2 ? "responsive" : "box"}
          allowEmpty={false}
          closeMode="hide"
        />
      ))}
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
