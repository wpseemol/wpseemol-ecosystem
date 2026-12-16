"use client";

import { BrandAdSlot } from "@/components/BrandAdSlot";
import { useAdsDismissed } from "@/lib/ads-dismiss";

/**
 * Site-wide personal branding units — edges only, dismissible, mobile-safe.
 * Close lives on BrandAdSlot only (one icon per ad).
 */
export function PageAds() {
  const { ready, dismissed } = useAdsDismissed();

  if (!ready || dismissed) return null;

  return (
    <>
      <div className="pointer-events-none fixed top-[4.75rem] right-3 z-20 hidden xl:block">
        <div className="pointer-events-auto relative">
          <BrandAdSlot format="box" className="shadow-lg" />
        </div>
      </div>

      <div className="pointer-events-none fixed bottom-3 left-3 z-20 hidden lg:block">
        <div className="pointer-events-auto relative w-[148px]">
          <BrandAdSlot
            format="sky"
            className="!min-h-[200px] !max-h-[220px] shadow-lg"
          />
        </div>
      </div>
      <div className="pointer-events-none fixed bottom-3 right-3 z-20 hidden lg:block">
        <div className="pointer-events-auto relative w-[148px]">
          <BrandAdSlot
            format="sky"
            className="!min-h-[200px] !max-h-[220px] shadow-lg"
          />
        </div>
      </div>

      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 px-3 pb-[max(0.65rem,env(safe-area-inset-bottom))] lg:hidden">
        <div className="pointer-events-auto relative mx-auto max-w-md">
          <BrandAdSlot format="banner" className="!min-h-[72px] shadow-lg" />
        </div>
      </div>
    </>
  );
}
