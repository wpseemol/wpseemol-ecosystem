"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { FlairButton } from "@/components/FlairButton";
import { NotificationBell } from "@/components/NotificationBell";
import { ThemeToggle } from "@/components/ThemeToggle";
import { UserAvatar } from "@/components/UserAvatar";
import { avatarSrc, headerFirstName } from "@/lib/auth";
import { useScrollHide } from "@/lib/use-scroll-hide";

const portfolioUrl = (
  process.env.NEXT_PUBLIC_WPSEEMOL_URL || "https://www.wpseemol.site"
).replace(/\/+$/, "");

const navLinks = [
  { href: "/play/ai", label: "vs AI" },
  { href: "/play/online", label: "Online" },
  { href: "/play/ai-channel", label: "AI Channel" },
  { href: "/friends", label: "Friends" },
] as const;

export function SiteHeader() {
  const { user, loading, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const menuId = useId();
  const accountId = useId();
  const headerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!menuOpen && !accountOpen) return;
    const onPointer = (e: MouseEvent) => {
      if (!headerRef.current?.contains(e.target as Node)) {
        setMenuOpen(false);
        setAccountOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMenuOpen(false);
        setAccountOpen(false);
      }
    };
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [menuOpen, accountOpen]);

  useEffect(() => {
    const close = () => {
      setMenuOpen(false);
      setAccountOpen(false);
    };
    window.addEventListener("resize", close);
    return () => window.removeEventListener("resize", close);
  }, []);

  const hidden = useScrollHide({ disabled: menuOpen || accountOpen });
  const firstName = user ? headerFirstName(user) : "";

  return (
    <header
      ref={headerRef}
      data-hidden={hidden || undefined}
      className="site-header sticky top-0 z-30 border-b border-line bg-ink/85 backdrop-blur-md"
    >
      <div className="shell flex h-14 items-center justify-between gap-3 sm:h-16 sm:gap-4">
        <Link
          href="/"
          className="flex min-w-0 shrink-0 items-center gap-2.5"
          onClick={() => setMenuOpen(false)}
        >
          <Image
            src="/icon-192.png"
            alt=""
            width={36}
            height={36}
            priority
            className="h-9 w-9 rounded-[0.65rem] shadow-[0_0_20px_-6px_rgb(27_99_255_/0.55)]"
          />
          <span className="min-w-0">
            <p className="font-mono text-2xs uppercase tracking-[0.16em] text-muted">
              wpSeemol
            </p>
            <span className="block truncate font-display text-base leading-none text-body sm:text-xl">
              Tic-Tac-Toe
            </span>
          </span>
        </Link>

        <nav className="flex min-w-0 items-center gap-1.5 sm:gap-2.5">
          {/* Desktop links */}
          <div className="mr-1 hidden items-center gap-4 lg:flex">
            {navLinks.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className="text-sm text-muted transition-colors hover:text-brand-ink"
              >
                {l.label}
              </Link>
            ))}
          </div>

          <a
            href={portfolioUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="hidden h-10 items-center rounded-xl border border-line bg-elev px-3 font-mono text-2xs uppercase tracking-[0.12em] text-muted transition-colors hover:text-brand-ink sm:inline-flex"
          >
            Site
          </a>
          <a
            href={`${portfolioUrl}/tools`}
            target="_blank"
            rel="noopener noreferrer"
            className="hidden h-10 items-center rounded-xl border border-line bg-elev px-3 font-mono text-2xs uppercase tracking-[0.12em] text-muted transition-colors hover:text-brand-ink md:inline-flex"
          >
            Tools
          </a>

          <ThemeToggle />

          {/* Mobile menu toggle */}
          <button
            type="button"
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-line bg-elev text-body transition-colors hover:bg-surface lg:hidden"
            aria-expanded={menuOpen}
            aria-controls={menuId}
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            onClick={() => {
              setAccountOpen(false);
              setMenuOpen((v) => !v);
            }}
          >
            {menuOpen ? (
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" aria-hidden>
                <path
                  d="M6 6l12 12M18 6L6 18"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" aria-hidden>
                <path
                  d="M4 7h16M4 12h16M4 17h16"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                />
              </svg>
            )}
          </button>

          {loading ? (
            <span
              className="inline-flex h-10 w-24 animate-pulse rounded-full border border-line bg-elev"
              aria-hidden
            />
          ) : user ? (
            <>
            <NotificationBell />
            <div className="relative hidden lg:block">
              <button
                type="button"
                className="inline-flex h-10 items-center gap-2 rounded-xl border border-line bg-elev py-1 pr-2.5 pl-1 transition-colors hover:bg-surface sm:pr-3"
                aria-expanded={accountOpen}
                aria-controls={accountId}
                aria-label={`Account — ${firstName}`}
                onClick={() => {
                  setMenuOpen(false);
                  setAccountOpen((v) => !v);
                }}
              >
                <UserAvatar
                  src={avatarSrc(user)}
                  name={firstName}
                  size={28}
                />
                <span className="hidden max-w-30 truncate text-sm font-medium text-body sm:inline">
                  {firstName}
                </span>
                <svg
                  viewBox="0 0 24 24"
                  className={`hidden h-3.5 w-3.5 text-muted transition-transform sm:block ${
                    accountOpen ? "rotate-180" : ""
                  }`}
                  fill="none"
                  aria-hidden
                >
                  <path
                    d="M6 9l6 6 6-6"
                    stroke="currentColor"
                    strokeWidth="1.75"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>

              {accountOpen ? (
                <div
                  id={accountId}
                  role="menu"
                  className="absolute top-[calc(100%+0.5rem)] right-0 z-40 min-w-48 overflow-hidden rounded-card border border-line bg-elev shadow-[0_16px_40px_-20px_rgb(0_0_0/0.45)]"
                >
                  <div className="border-b border-line px-3.5 py-3">
                    <p className="truncate text-sm font-medium text-body">
                      {firstName}
                    </p>
                    <p className="mt-0.5 truncate font-mono text-2xs text-muted">
                      {user.email}
                    </p>
                  </div>
                  <div className="p-1.5">
                    <Link
                      href="/account"
                      role="menuitem"
                      className="block rounded-lg px-3 py-2 text-sm text-body transition-colors hover:bg-surface"
                      onClick={() => setAccountOpen(false)}
                    >
                      Account
                    </Link>
                    <Link
                      href="/friends"
                      role="menuitem"
                      className="block rounded-lg px-3 py-2 text-sm text-body transition-colors hover:bg-surface"
                      onClick={() => setAccountOpen(false)}
                    >
                      Friends
                    </Link>
                    <button
                      type="button"
                      role="menuitem"
                      className="block w-full rounded-lg px-3 py-2 text-left text-sm text-danger transition-colors hover:bg-surface"
                      onClick={() => {
                        setAccountOpen(false);
                        void logout();
                      }}
                    >
                      Log out
                    </button>
                  </div>
                </div>
              ) : null}
            </div>
            </>
          ) : (
            <span className="hidden lg:block">
              <FlairButton
                href="/login"
                variant="primary"
                className="h-10! min-w-23 px-4! py-2! text-sm!"
              >
                Sign in
              </FlairButton>
            </span>
          )}
        </nav>
      </div>

      {/* Mobile / tablet nav panel */}
      {menuOpen ? (
        <div
          id={menuId}
          className="border-t border-line bg-ink lg:hidden"
        >
          <div className="shell flex flex-col gap-1 py-3">
            {navLinks.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className="rounded-xl px-3 py-2.5 text-sm font-medium text-body transition-colors hover:bg-surface"
                onClick={() => setMenuOpen(false)}
              >
                {l.label}
              </Link>
            ))}
            <a
              href={portfolioUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-xl px-3 py-2.5 font-mono text-2xs uppercase tracking-[0.12em] text-muted transition-colors hover:bg-surface hover:text-brand-ink sm:hidden"
              onClick={() => setMenuOpen(false)}
            >
              Portfolio site
            </a>
            <a
              href={`${portfolioUrl}/tools`}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-xl px-3 py-2.5 font-mono text-2xs uppercase tracking-[0.12em] text-muted transition-colors hover:bg-surface hover:text-brand-ink md:hidden"
              onClick={() => setMenuOpen(false)}
            >
              All tools
            </a>
          </div>
        </div>
      ) : null}
    </header>
  );
}
