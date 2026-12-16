"use client";

import { useEffect, useState } from "react";
import { BrandAdSlot } from "@/components/BrandAdSlot";

type SlotPos = "right" | "left" | "bottom";

function pickPos(): SlotPos {
  if (typeof window === "undefined") return "right";
  if (window.matchMedia("(max-width: 1023px)").matches) return "bottom";
  return Math.random() > 0.45 ? "right" : "left";
}

/**
 * One live AdSense-style unit at a time — random position + random fill/empty.
 * Close on the unit only hides that slot, not other page ads.
 */
export function PageAds() {
  const [pos, setPos] = useState<SlotPos>("right");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setPos(pickPos());
    setMounted(true);

    let timer = 0;
    const schedule = () => {
      timer = window.setTimeout(() => {
        setPos(pickPos());
        schedule();
      }, 28000 + Math.floor(Math.random() * 22000));
    };
    schedule();
    return () => window.clearTimeout(timer);
  }, []);

  if (!mounted) return null;

  const wrap =
    pos === "bottom"
      ? "pointer-events-none fixed inset-x-0 bottom-0 z-20 px-3 pb-[max(0.65rem,env(safe-area-inset-bottom))]"
      : pos === "left"
        ? "pointer-events-none fixed bottom-3 left-3 z-20 hidden lg:block"
        : "pointer-events-none fixed top-[4.75rem] right-3 z-20 hidden lg:block";

  // Prefer medium rectangle / leaderboard — text ads look broken in ultra-narrow sky
  const format = pos === "bottom" ? "banner" : "box";

  return (
    <div className={wrap} key={pos}>
      <div
        className={`pointer-events-auto relative ${
          pos === "bottom" ? "mx-auto max-w-md" : "w-[300px]"
        }`}
      >
        <BrandAdSlot format={format} allowEmpty />
      </div>
    </div>
  );
}
