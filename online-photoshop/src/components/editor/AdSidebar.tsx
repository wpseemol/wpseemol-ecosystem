"use client";

import { useEffect } from "react";
import { useEditorStore } from "@/store/useEditorStore";

const ADS_KEY = "ops-ads-collapsed";

export function AdSidebar() {
  const collapsed = useEditorStore((s) => s.adCollapsed);
  const setAdCollapsed = useEditorStore((s) => s.setAdCollapsed);

  useEffect(() => {
    try {
      if (sessionStorage.getItem(ADS_KEY) === "1") setAdCollapsed(true);
    } catch {
      // ignore
    }
  }, [setAdCollapsed]);

  if (collapsed) {
    return (
      <button
        type="button"
        onClick={() => setAdCollapsed(false)}
        className="hidden h-full w-8 shrink-0 items-center justify-center border-l border-line bg-elev text-2xs font-semibold uppercase tracking-[0.14em] text-muted hover:bg-surface lg:flex"
        title="Show ad space"
      >
        <span className="-rotate-90 whitespace-nowrap">Ads</span>
      </button>
    );
  }

  return (
    <aside className="hidden w-[300px] shrink-0 flex-col border-l border-line bg-elev lg:flex">
      <div className="flex h-9 items-center justify-between border-b border-line px-3">
        <span className="text-2xs font-semibold uppercase tracking-[0.14em] text-muted">
          Ad Space
        </span>
        <button
          type="button"
          onClick={() => setAdCollapsed(true)}
          className="rounded px-1.5 py-0.5 text-xs text-muted hover:bg-surface hover:text-body"
          aria-label="Close all ads"
          title="Close all ads"
        >
          ›
        </button>
      </div>
      <div className="flex flex-1 flex-col gap-3 overflow-y-auto p-3">
        <div className="flex min-h-[250px] flex-col items-center justify-center rounded-xl border border-dashed border-line bg-surface px-4 text-center">
          <p className="font-display text-sm text-body">300 × 250</p>
          <p className="mt-1 text-xs text-muted">
            Reserved for ad units / house promos
          </p>
        </div>
        <div className="rounded-xl border border-line bg-brand-50 p-4 dark:bg-brand-950/40">
          <p className="font-display text-sm text-brand-ink">wpseemol studio</p>
          <p className="mt-1 text-xs text-muted">
            Multi-layer editing in the browser — part of the wpseemol ecosystem.
          </p>
          <div className="mt-3 flex flex-wrap gap-3">
            <a
              href={(
                process.env.NEXT_PUBLIC_WPSEEMOL_URL ||
                "https://www.wpseemol.site"
              ).replace(/\/+$/, "")}
              className="inline-flex text-xs font-semibold text-brand hover:underline"
              target="_blank"
              rel="noreferrer"
            >
              Home →
            </a>
            <a
              href={`${(
                process.env.NEXT_PUBLIC_WPSEEMOL_URL ||
                "https://www.wpseemol.site"
              ).replace(/\/+$/, "")}/tools`}
              className="inline-flex text-xs font-semibold text-brand hover:underline"
              target="_blank"
              rel="noreferrer"
            >
              All tools →
            </a>
          </div>
        </div>
        <div className="flex min-h-[100px] items-center justify-center rounded-xl border border-dashed border-line bg-surface text-xs text-muted">
          300 × 100 promo
        </div>
      </div>
    </aside>
  );
}
