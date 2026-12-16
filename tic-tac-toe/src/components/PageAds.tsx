"use client";

import { BrandAdSlot } from "@/components/BrandAdSlot";
import { useAdsDismissed } from "@/lib/ads-dismiss";

/**
 * Site-wide personal branding units — edges only, dismissible, mobile-safe.
 * Closing any closer hides every ad (including in-page BrandAdSlot units).
 */
export function PageAds() {
  const { ready, dismissed, dismiss } = useAdsDismissed();

  if (!ready || dismissed) return null;

  return (
    <>
      <div className="pointer-events-none fixed top-[4.75rem] right-3 z-20 hidden xl:block">
        <div className="pointer-events-auto relative">
          <DismissBtn onClick={dismiss} />
          <BrandAdSlot format="box" className="shadow-lg" />
        </div>
      </div>

      <div className="pointer-events-none fixed bottom-3 left-3 z-20 hidden lg:block">
        <div className="pointer-events-auto relative w-[148px]">
          <DismissBtn onClick={dismiss} />
          <BrandAdSlot
            format="sky"
            className="!min-h-[200px] !max-h-[220px] shadow-lg"
          />
        </div>
      </div>
      <div className="pointer-events-none fixed bottom-3 right-3 z-20 hidden lg:block">
        <div className="pointer-events-auto relative w-[148px]">
          <DismissBtn onClick={dismiss} />
          <BrandAdSlot
            format="sky"
            className="!min-h-[200px] !max-h-[220px] shadow-lg"
          />
        </div>
      </div>

      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 px-3 pb-[max(0.65rem,env(safe-area-inset-bottom))] lg:hidden">
        <div className="pointer-events-auto relative mx-auto max-w-md">
          <DismissBtn onClick={dismiss} />
          <BrandAdSlot format="banner" className="!min-h-[72px] shadow-lg" />
        </div>
      </div>
    </>
  );
}

function DismissBtn({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="absolute -top-2 -right-2 z-10 grid h-6 w-6 place-items-center rounded-full border border-line bg-elev text-muted shadow-sm hover:text-body"
      aria-label="Hide ads for this session"
      title="Hide ads"
    >
      <svg viewBox="0 0 24 24" className="h-3 w-3" fill="none" aria-hidden>
        <path
          d="M6 6l12 12M18 6L6 18"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
    </button>
  );
}
