"use client";

import { useEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import FlairButton from "@/components/FlairButton";
import {
  detectCurrency,
  packagePriceLabel,
  type DevPackage,
  type PriceCurrency,
} from "@/lib/packages";
import PackageOrbit from "@/components/PackageOrbit";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
}

type Props = {
  packages: DevPackage[];
};

/** Editorial package list — localized USD / BDT, GSAP row reveals. */
export default function PackagesStrip({ packages }: Props) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [currency, setCurrency] = useState<PriceCurrency>("USD");

  useEffect(() => {
    setCurrency(detectCurrency());
  }, []);

  useEffect(() => {
    const root = rootRef.current;
    if (!root || packages.length < 1) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) return;

    const rows = root.querySelectorAll<HTMLElement>("[data-pkg-row]");
    const ctx = gsap.context(() => {
      gsap.from(rows, {
        y: 28,
        opacity: 0,
        duration: 0.7,
        stagger: 0.12,
        ease: "power3.out",
        scrollTrigger: {
          trigger: root,
          start: "top 78%",
        },
      });
    }, root);

    return () => ctx.revert();
  }, [packages.length]);

  if (!packages.length) return null;

  return (
    <div ref={rootRef} className="shell relative">
      <div className="pointer-events-none absolute -top-8 right-0 hidden h-48 w-48 opacity-70 lg:block xl:h-56 xl:w-56">
        <PackageOrbit />
      </div>

      <div className="mb-6 flex flex-wrap items-end justify-between gap-3 border-b border-line pb-4 lg:mb-8">
        <div>
          <p className="font-mono text-2xs uppercase tracking-[0.16em] text-muted">
            Hire · packages
          </p>
          <h2
            id="packages-heading"
            className="mt-1 font-display text-2xl font-bold tracking-tight sm:text-3xl"
          >
            What you can buy
          </h2>
        </div>
        <p className="max-w-xs text-right font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
          Prices in {currency === "BDT" ? "BDT (৳)" : "USD ($)"}
          <span className="mt-0.5 block normal-case tracking-normal text-muted/80">
            {currency === "BDT"
              ? "Detected Bangladesh"
              : "International"}
          </span>
        </p>
      </div>

      <ul className="divide-y divide-line border-y border-line">
        {packages.map((pkg, i) => (
          <li
            key={pkg.slug}
            data-pkg-row
            className="grid gap-4 py-6 sm:grid-cols-[4.5rem_minmax(0,1fr)_auto] sm:items-start sm:gap-6 sm:py-7 lg:grid-cols-[5rem_minmax(0,1.1fr)_minmax(0,0.9fr)_auto]"
          >
            <span className="font-mono text-2xs text-muted">
              {String(i + 1).padStart(2, "0")}
            </span>

            <div className="min-w-0">
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <h3 className="font-display text-xl font-semibold tracking-tight sm:text-2xl">
                  {pkg.name}
                </h3>
                <span className="font-mono text-xs text-brand-ink sm:text-sm">
                  {packagePriceLabel(pkg, currency)}
                </span>
              </div>
              <p className="mt-1.5 max-w-md text-sm leading-relaxed text-muted">
                {pkg.tagline}
              </p>
            </div>

            <ul className="hidden space-y-1.5 lg:block">
              {pkg.includes.slice(0, 3).map((item) => (
                <li key={item} className="text-sm text-muted">
                  {item}
                </li>
              ))}
            </ul>

            <div className="sm:pt-0.5">
              <FlairButton
                href={pkg.href}
                variant={i === 1 ? "primary" : "ghost"}
                className="px-4! py-2! text-sm!"
              >
                {pkg.cta}
              </FlairButton>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
