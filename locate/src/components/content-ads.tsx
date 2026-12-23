"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { InlineAdRow } from "./InlineAd";

const ChosenSlots = createContext<ReadonlySet<string>>(new Set());

function shuffle<T>(list: readonly T[]): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

/**
 * Picks `min`–`max` of the page's `slots` at random per visit (after mount, so
 * SSR HTML has no ads and nothing mismatches). `<ContentAd slot>` renders only
 * when its slot was picked — different spots and formats every visit.
 */
export function ContentAdSlots({
  slots,
  min = 2,
  max = 3,
  children,
}: {
  slots: readonly string[];
  min?: number;
  max?: number;
  children: ReactNode;
}) {
  const [chosen, setChosen] = useState<ReadonlySet<string>>(new Set());

  useEffect(() => {
    const t = window.setTimeout(() => {
      const count = min + Math.floor(Math.random() * (max - min + 1));
      setChosen(new Set(shuffle(slots).slice(0, count)));
    }, 0);
    return () => window.clearTimeout(t);
    // Pick once per visit so ads don't jump while reading.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return <ChosenSlots.Provider value={chosen}>{children}</ChosenSlots.Provider>;
}

export function ContentAd({
  slot,
  max,
  className,
}: {
  slot: string;
  max?: number;
  className?: string;
}) {
  if (!useContext(ChosenSlots).has(slot)) return null;
  return <InlineAdRow max={max} className={className} />;
}
