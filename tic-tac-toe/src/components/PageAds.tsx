"use client";

import { useEffect, useState } from "react";
import { BrandAdSlot } from "@/components/BrandAdSlot";

/**
 * Single floating ad — right-center on desktop, bottom banner on mobile.
 * Close only hides this slot; creatives rotate with theme-matched chrome.
 */
export function PageAds() {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) return null;

  return (
    <>
      {/* Desktop / large: vertical center on the right */}
      <div className="pointer-events-none fixed top-1/2 right-3 z-20 hidden -translate-y-1/2 lg:block">
        <div className="pointer-events-auto w-[280px]">
          <BrandAdSlot format="box" allowEmpty />
        </div>
      </div>

      {/* Mobile: bottom banner only */}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 px-3 pb-[max(0.65rem,env(safe-area-inset-bottom))] lg:hidden">
        <div className="pointer-events-auto relative mx-auto max-w-md">
          <BrandAdSlot format="banner" allowEmpty />
        </div>
      </div>
    </>
  );
}
