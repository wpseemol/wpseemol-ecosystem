"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import site from "@/data/site.json";
import { getLenis } from "@/lib/lenis";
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
 * Adobe-style footer: black content plate scrolls over a bottom-pinned
 * full-vw `wpSeemol` mark. `--footer-logo-entry-progress` (0→100) lifts
 * it so the wordmark appears from behind as the user scrolls.
 */
export default function Footer() {
  const p = site.profile;
  const year = new Date().getFullYear();
  const rootRef = useRef<HTMLElement>(null);
  const logoRef = useRef<HTMLDivElement>(null);
  const markRef = useRef<HTMLParagraphElement>(null);
  const slotRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    const logo = logoRef.current;
    const mark = markRef.current;
    const slot = slotRef.current;
    if (!root || !logo || !mark || !slot) return;

    const fitWidth = () => {
      const vw = window.innerWidth;
      // 4px tracking, exact full-vw fit — tight crop, no empty padding
      mark.style.width = "max-content";
      mark.style.letterSpacing = "4px";
      mark.style.fontSize = "200px";
      const measured = Math.max(1, mark.scrollWidth);
      // +8px target cancels trailing letter-spacing so ink hits both edges
      const size = Math.max(48, (200 * (vw + 8)) / measured);
      mark.style.fontSize = `${size}px`;
      mark.style.width = "";
      // Tall crop — letter tops kiss the footer plate; bottoms clip at floor
      const band = Math.max(96, Math.round(size * 0.82));
      logo.style.height = `${band}px`;
      slot.style.height = `${band}px`;
      root.style.setProperty("--footer-logo-band", `${band}px`);
    };

    const update = () => {
      const rect = root.getBoundingClientRect();
      const vh = window.innerHeight;
      const travel = Math.max(1, Math.min(rect.height, vh * 1.25));
      const raw = ((vh - rect.top) / travel) * 100;
      const progress = Math.max(0, Math.min(100, raw));
      logo.style.setProperty(
        "--footer-logo-entry-progress",
        progress.toFixed(4),
      );

      // Pin to viewport bottom while the footer intersects the screen —
      // content (z-10) scrolls over it; mark shows from behind.
      const visible = rect.top < vh && rect.bottom > 0;
      if (visible) {
        logo.classList.add("is-pinned");
      } else {
        logo.classList.remove("is-pinned");
      }
    };

    const runFit = () => {
      fitWidth();
      update();
    };
    runFit();
    void document.fonts.ready.then(runFit);

    const ro = new ResizeObserver(runFit);
    ro.observe(root);
    ro.observe(mark);
    window.addEventListener("resize", runFit, { passive: true });

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      logo.style.setProperty("--footer-logo-entry-progress", "100");
      logo.classList.add("is-pinned");
      return () => ro.disconnect();
    }

    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        update();
        ticking = false;
      });
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });

    let lenisUnsub: (() => void) | undefined;
    const attachLenis = () => {
      const lenis = getLenis();
      if (!lenis || lenisUnsub) return;
      lenis.on("scroll", onScroll);
      lenisUnsub = () => lenis.off("scroll", onScroll);
    };
    attachLenis();
    const lenisTimer = window.setInterval(attachLenis, 200);
    window.setTimeout(() => clearInterval(lenisTimer), 2500);

    return () => {
      ro.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      window.removeEventListener("resize", runFit);
      clearInterval(lenisTimer);
      lenisUnsub?.();
    };
  }, []);

  return (
    <footer ref={rootRef} className="relative mt-24 bg-black text-white">
      {/* In-flow height reserve so the page can scroll past the pinned mark */}
      <div
        ref={slotRef}
        aria-hidden
        className="pointer-events-none"
        style={{ height: "var(--footer-logo-band, 28vw)" }}
      />

      {/* Pinned full-vw mark — scaleX locks glyph width to 100vw */}
      <div
        ref={logoRef}
        className="feds-footer-logo pointer-events-none absolute inset-x-0 bottom-0 z-0 w-screen overflow-hidden select-none"
        style={{
          ["--footer-logo-entry-progress" as string]: 0,
          height: "var(--footer-logo-band, 28vw)",
        }}
        aria-hidden
      >
        <p
          ref={markRef}
          className="feds-footer-logo__mark whitespace-nowrap text-center font-display font-extrabold text-white will-change-transform"
          style={{ letterSpacing: "4px" }}
        >
          wpSeemol
        </p>
      </div>

      {/* Content scrolls over the mark (reveals it from behind) */}
      <div
        className="relative z-10"
        style={{ marginTop: "calc(var(--footer-logo-band, 28vw) * -1)" }}
      >
        <div className="shell relative bg-black pt-16 pb-10 sm:pt-20 sm:pb-12">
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

          <div className="mt-12 border-t border-white/10 pt-8">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-white/45">
              Featured stack
            </p>
            <ul className="mt-4 flex flex-wrap gap-x-6 gap-y-3">
              {["Next.js", "React", "Laravel", "Node.js", "Shopify"].map(
                (name) => (
                  <li
                    key={name}
                    className="inline-flex items-center gap-2 text-sm text-white/70"
                  >
                    <span className="grid h-7 w-7 place-items-center rounded border border-white/20 font-mono text-[10px] text-white/80">
                      {name.slice(0, 2)}
                    </span>
                    {name}
                  </li>
                ),
              )}
            </ul>
          </div>

          <div className="mt-10 flex flex-col gap-5 border-t border-white/10 pt-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-col gap-2 text-xs text-white/45 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-4">
              <p>
                © {year} {p.name}
              </p>
              <Link href="/about" className="hover:text-white">
                About
              </Link>
              <Link href="/contact" className="hover:text-white">
                Contact
              </Link>
              <a
                href={site.socials[0]?.url}
                className="hover:text-white"
                target="_blank"
                rel="noopener noreferrer"
              >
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
                    rel={
                      s.icon === "mail" ? undefined : "noopener noreferrer me"
                    }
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

        {/* Clearance = band height — mark fills it, no empty gap above/below */}
        <div
          aria-hidden
          className="bg-transparent"
          style={{ height: "var(--footer-logo-band, 28vw)" }}
        />
      </div>
    </footer>
  );
}
