"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import site from "@/data/site.json";
import { SOCIAL_ICONS } from "./Icons";
import FlairButton from "./FlairButton";

const NAV = [
  { href: "/", label: "Home" },
  { href: "/about", label: "About" },
  { href: "/services", label: "Services" },
  { href: "/projects", label: "Projects" },
  { href: "/contact", label: "Contact" },
];

/**
 * Adobe-inspired black footer: link columns, legal/social bar, and a
 * full-width WPSEEMOL mark driven by `--footer-logo-entry-progress`.
 */
export default function Footer() {
  const p = site.profile;
  const year = new Date().getFullYear();
  const rootRef = useRef<HTMLElement>(null);
  const logoRef = useRef<HTMLDivElement>(null);
  const markRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    const logo = logoRef.current;
    const mark = markRef.current;
    if (!root || !logo || !mark) return;

    const fitWidth = () => {
      // Probe at 100px, then scale so WPSEEMOL fills ~96% of footer width
      mark.style.fontSize = "100px";
      const target = root.clientWidth * 0.96;
      const measured = mark.scrollWidth || 1;
      mark.style.fontSize = `${Math.max(40, (100 * target) / measured)}px`;
    };

    /**
     * Adobe feds-footer-logo pattern:
     * `--footer-logo-entry-progress` updates as the footer scrolls in (0 → 100).
     * CSS maps that progress to translateY (50% sunk → rest).
     */
    const updateProgress = () => {
      const rect = root.getBoundingClientRect();
      const vh = window.innerHeight;
      // 0 when footer top hits viewport bottom; 100 when footer bottom hits viewport bottom
      const travel = Math.max(1, Math.min(rect.height, vh));
      const raw = ((vh - rect.top) / travel) * 100;
      const progress = Math.max(0, Math.min(100, raw));
      logo.style.setProperty(
        "--footer-logo-entry-progress",
        progress.toFixed(4),
      );
    };

    fitWidth();
    updateProgress();

    const ro = new ResizeObserver(() => {
      fitWidth();
      updateProgress();
    });
    ro.observe(root);

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      logo.style.setProperty("--footer-logo-entry-progress", "100");
      return () => ro.disconnect();
    }

    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        updateProgress();
        ticking = false;
      });
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });

    return () => {
      ro.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  return (
    <footer
      ref={rootRef}
      className="relative mt-24 overflow-hidden bg-black text-white"
    >
      <div className="shell relative pt-16 pb-8 sm:pt-20 sm:pb-10">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4 lg:gap-8">
          <div className="sm:col-span-2 lg:col-span-1">
            <p className="font-display text-lg font-semibold tracking-tight">
              wpseemol
            </p>
            <p className="mt-3 max-w-xs text-sm leading-relaxed text-white/55">
              {p.name} — {p.role}. Remote from {p.location.city},{" "}
              {p.location.country}.
            </p>
            <div className="mt-5">
              <FlairButton
                href="/contact"
                variant="stroke"
                flairColor="#ffffff"
                className="!border-white/80 !text-white hover:!text-black"
              >
                Hire me
              </FlairButton>
            </div>
          </div>

          <nav aria-label="Footer pages">
            <h2 className="text-sm font-semibold text-white">Pages</h2>
            <ul className="mt-4 space-y-2.5">
              {NAV.map((l) => (
                <li key={l.href}>
                  <Link
                    href={l.href}
                    className="text-sm text-white/55 transition-colors hover:text-white"
                  >
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label="Footer services">
            <h2 className="text-sm font-semibold text-white">What I build</h2>
            <ul className="mt-4 space-y-2.5">
              {site.services.map((s) => (
                <li key={s.slug}>
                  <Link
                    href={`/services#${s.slug}`}
                    className="text-sm text-white/55 transition-colors hover:text-white"
                  >
                    {s.stack[0]} development
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div>
            <h2 className="text-sm font-semibold text-white">Connect</h2>
            <ul className="mt-4 space-y-2.5">
              <li>
                <a
                  href={`mailto:${p.email}`}
                  className="text-sm text-white/55 transition-colors hover:text-white"
                >
                  {p.email}
                </a>
              </li>
              {site.socials
                .filter((s) => s.icon !== "mail")
                .map((s) => (
                  <li key={s.name}>
                    <a
                      href={s.url}
                      target="_blank"
                      rel="noopener noreferrer me"
                      className="text-sm text-white/55 transition-colors hover:text-white"
                    >
                      {s.name}
                    </a>
                  </li>
                ))}
            </ul>
          </div>
        </div>

        {/* Featured stack — Adobe “featured products” strip */}
        <div className="mt-12 border-t border-white/10 pt-8">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-white/45">
            Featured stack
          </p>
          <ul className="mt-4 flex flex-wrap gap-x-6 gap-y-3">
            {["Next.js", "React", "Laravel", "Node.js", "Shopify"].map((name) => (
              <li
                key={name}
                className="inline-flex items-center gap-2 text-sm text-white/70"
              >
                <span className="grid h-7 w-7 place-items-center rounded border border-white/20 font-mono text-[10px] text-white/80">
                  {name.slice(0, 2)}
                </span>
                {name}
              </li>
            ))}
          </ul>
        </div>

        {/* Legal + social */}
        <div className="mt-10 flex flex-col gap-5 border-t border-white/10 pt-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-col gap-2 text-xs text-white/45 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-4">
            <p>© {year} {p.name}</p>
            <Link href="/about" className="hover:text-white">
              About
            </Link>
            <Link href="/contact" className="hover:text-white">
              Contact
            </Link>
            <a href={site.socials[0]?.url} className="hover:text-white" target="_blank" rel="noopener noreferrer">
              GitHub
            </a>
          </div>

          <div className="flex gap-2">
            {site.socials.map((s) => {
              const Icon = SOCIAL_ICONS[s.icon];
              return (
                <a
                  key={s.name}
                  href={s.url}
                  target={s.icon === "mail" ? undefined : "_blank"}
                  rel={s.icon === "mail" ? undefined : "noopener noreferrer me"}
                  aria-label={`${p.name} on ${s.name}`}
                  className="grid h-9 w-9 place-items-center rounded-full border border-white/20 text-white/70 transition-colors hover:border-white/50 hover:text-white"
                >
                  {Icon ? <Icon width={15} height={15} /> : null}
                </a>
              );
            })}
          </div>
        </div>
      </div>

      {/* Adobe-style logo: progress CSS var drives rise-from-below */}
      <div
        ref={logoRef}
        className="feds-footer-logo pointer-events-none relative w-full overflow-hidden select-none"
        style={{ ["--footer-logo-entry-progress" as string]: 0 }}
        aria-hidden
      >
        <p
          ref={markRef}
          className="feds-footer-logo__mark w-full origin-bottom whitespace-nowrap text-center font-display font-extrabold uppercase leading-none tracking-[-0.045em] text-white will-change-transform"
          style={{ paddingBottom: "0.04em" }}
        >
          WPSEEMOL
        </p>
      </div>
    </footer>
  );
}
