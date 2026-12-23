"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "@/components/ThemeProvider";

const wpseemolUrl = (
  process.env.NEXT_PUBLIC_WPSEEMOL_URL || "https://www.wpseemol.site"
).replace(/\/+$/, "");

const NAV = [
  { href: "/", label: "Home" },
  { href: "/play", label: "Play" },
  { href: "/#how-to-play", label: "How to play" },
];

const EXTERNAL = [
  { href: `${wpseemolUrl}/tools`, label: "Tools" },
  { href: wpseemolUrl, label: "wpseemol" },
];

const LOGO_FILLED = new Set([0, 4, 8]);

export function SiteHeader() {
  const { theme, toggleTheme } = useTheme();
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-50 border-b border-line bg-ink/80 backdrop-blur-md">
      <div className="shell flex h-14 items-center justify-between gap-4 md:h-16">
        <Link href="/" className="group flex items-center gap-2.5" aria-label="Sudoku home">
          <span
            aria-hidden
            className="grid size-8 grid-cols-3 gap-0.5 rounded-lg bg-brand p-1.5 shadow-lg shadow-brand/30 transition-transform group-hover:rotate-6"
          >
            {Array.from({ length: 9 }, (_, i) => (
              <span
                key={i}
                className={`rounded-xs ${LOGO_FILLED.has(i) ? "bg-white" : "bg-white/35"}`}
              />
            ))}
          </span>
          <span className="flex flex-col leading-none">
            <span className="font-display text-lg font-extrabold tracking-tight text-body">
              Sudoku
            </span>
            <span className="mt-0.5 font-mono text-2xs text-muted">by wpseemol</span>
          </span>
        </Link>

        <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
          {NAV.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`rounded-full px-3.5 py-1.5 text-sm font-semibold transition-colors ${
                  active
                    ? "bg-brand/15 text-brand-ink"
                    : "text-muted hover:bg-surface hover:text-body"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
          <span aria-hidden className="mx-2 h-5 w-px bg-line" />
          {EXTERNAL.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="rounded-full px-3 py-1.5 text-sm font-semibold text-muted transition-colors hover:bg-surface hover:text-body"
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
            className="grid size-9 place-items-center rounded-full border border-line text-muted transition-colors hover:border-brand hover:text-body"
          >
            {theme === "dark" ? <SunIcon /> : <MoonIcon />}
          </button>
          {pathname !== "/play" ? (
            <Link
              href="/play"
              className="rounded-full bg-brand px-4 py-2 text-sm font-semibold text-white shadow-lg shadow-brand/25 transition-colors hover:bg-brand-600"
            >
              Play now
            </Link>
          ) : null}
        </div>
      </div>
    </header>
  );
}

function SunIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
    </svg>
  );
}
