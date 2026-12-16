"use client";

import FlairButton from "@/components/FlairButton";
import type { DevPackage } from "@/lib/packages";

type Props = {
  packages: DevPackage[];
};

/** Developer packages you can hire — simple modern strip under tools. */
export default function PackagesStrip({ packages }: Props) {
  if (!packages.length) return null;

  return (
    <div className="shell">
      <div className="grid gap-4 md:grid-cols-3">
        {packages.map((pkg, i) => (
          <article
            key={pkg.slug}
            className="flex flex-col rounded-2xl border border-line bg-elev p-5 sm:p-6"
          >
            <p className="font-mono text-2xs uppercase tracking-[0.16em] text-muted">
              Package {String(i + 1).padStart(2, "0")}
            </p>
            <div className="mt-2 flex items-baseline justify-between gap-3">
              <h3 className="font-display text-xl font-bold tracking-tight">
                {pkg.name}
              </h3>
              <span className="shrink-0 font-mono text-2xs text-brand-ink">
                {pkg.priceLabel}
              </span>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              {pkg.tagline}
            </p>
            <ul className="mt-4 flex-1 space-y-2">
              {pkg.includes.map((item) => (
                <li
                  key={item}
                  className="flex gap-2 text-sm text-body/90"
                >
                  <span
                    className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500"
                    aria-hidden
                  />
                  {item}
                </li>
              ))}
            </ul>
            <div className="mt-6">
              <FlairButton
                href={pkg.href}
                variant={i === 1 ? "primary" : "ghost"}
                className="w-full justify-center px-4! py-2.5! text-sm!"
              >
                {pkg.cta}
              </FlairButton>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
