"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { adDisplay, ensureAdFeed } from "@/lib/ad-feed";
import { InlineAdRow } from "./InlineAd";

export type ColumnAdFormat = "box" | "responsive";

type AdPlan = {
  spots: Readonly<Record<string, number>>;
  column: readonly ColumnAdFormat[];
};

const EMPTY_PLAN: AdPlan = { spots: {}, column: [] };
const COLUMN_FORMATS: ColumnAdFormat[] = ["responsive", "responsive", "box"];
const PlanContext = createContext<AdPlan>(EMPTY_PLAN);

const COLUMN_MAX = 4;
/** Phones have no ad column and little room — keep the page light. */
const PHONE_MAX = 3;

function randInt(min: number, max: number) {
  return min + Math.floor(Math.random() * (max - min + 1));
}

function shuffle<T>(list: readonly T[]): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

/**
 * One page-wide ad budget: `perPageMin`–`perPageMax` ads in total (from
 * backend-api, 1–7 by default), split between the right column and the
 * content spots. Most spots get one banner; a few get 2–3 cards side by side.
 */
function planAds(slots: readonly string[], withColumn: boolean): AdPlan {
  const { perPageMin, perPageMax } = adDisplay();
  let total = randInt(perPageMin, perPageMax);
  if (!withColumn) total = Math.min(total, PHONE_MAX);
  if (total <= 0) return EMPTY_PLAN;

  let column = 0;
  if (withColumn) {
    column =
      total === 1 ? randInt(0, 1) : randInt(1, Math.min(COLUMN_MAX, total - 1));
  }

  let left = total - column;
  const spots: Record<string, number> = {};
  for (const slot of shuffle(slots)) {
    if (left <= 0) break;
    const roll = Math.random();
    const n = left >= 3 && roll < 0.1 ? 3 : left >= 2 && roll < 0.3 ? 2 : 1;
    spots[slot] = n;
    left -= n;
  }
  if (withColumn && left > 0) column = Math.min(COLUMN_MAX, column + left);

  return {
    spots,
    column: Array.from(
      { length: column },
      () => COLUMN_FORMATS[Math.floor(Math.random() * COLUMN_FORMATS.length)]!,
    ),
  };
}

/**
 * Plans the page's ads once per visit (after mount, so SSR HTML has no ads).
 * `<ContentAd slot>` and `<AdColumn>` read their share from here.
 */
export function ContentAdSlots({
  slots,
  children,
}: {
  slots: readonly string[];
  children: ReactNode;
}) {
  const [plan, setPlan] = useState<AdPlan>(EMPTY_PLAN);

  useEffect(() => {
    let cancelled = false;
    void ensureAdFeed().then(() => {
      if (cancelled) return;
      const withColumn = window.matchMedia("(min-width: 1024px)").matches;
      setPlan(planAds(slots, withColumn));
    });
    return () => {
      cancelled = true;
    };
    // Plan once per visit so ads don't jump while reading.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return <PlanContext.Provider value={plan}>{children}</PlanContext.Provider>;
}

/** The right column's share of the page ad budget (one format per ad). */
export function useColumnAds(): readonly ColumnAdFormat[] {
  return useContext(PlanContext).column;
}

export function ContentAd({
  slot,
  className,
}: {
  slot: string;
  className?: string;
}) {
  const count = useContext(PlanContext).spots[slot];
  if (!count) return null;
  return <InlineAdRow count={count} className={className} />;
}
