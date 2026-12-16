"use client";

import { wpseemolHostLabel, wpseemolSiteUrl } from "@/lib/site";

type AdItem = {
  headline: string;
  description: string;
  displayUrl: string;
  href: string;
};

function AdLabel() {
  return (
    <span className="inline-flex items-center rounded-[3px] border border-[#1a73e8]/50 bg-transparent px-1 py-px font-sans text-[11px] font-medium leading-none text-[#1a73e8] dark:border-brand-300/60 dark:text-brand-300">
      Ad
    </span>
  );
}

function SponsoredAd({ ad }: { ad: AdItem }) {
  return (
    <a
      href={ad.href}
      target="_blank"
      rel="noopener noreferrer sponsored"
      className="block rounded-xl border border-line bg-surface p-3 transition-colors active:bg-elev sm:p-3.5"
    >
      <div className="flex items-center gap-2">
        <AdLabel />
        <span className="truncate text-[12px] text-muted">{ad.displayUrl}</span>
      </div>
      <p className="mt-1.5 text-[15px] font-medium leading-snug text-[#1a0dab] dark:text-brand-300 sm:text-[16px]">
        {ad.headline}
      </p>
      <p className="mt-1 text-[13px] leading-snug text-muted">{ad.description}</p>
    </a>
  );
}

export function BrandPanel() {
  const href = wpseemolSiteUrl();
  const host = wpseemolHostLabel();
  const ad: AdItem = {
    headline: `${host} — tools & portfolio`,
    description:
      "Developer site, free tools, and projects by Seemol Chakroborti.",
    displayUrl: host,
    href,
  };

  return (
    <aside className="space-y-3" aria-label="Sponsored">
      <SponsoredAd ad={ad} />
    </aside>
  );
}
