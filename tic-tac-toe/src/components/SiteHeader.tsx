"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useAuth } from "@/components/AuthProvider";
import { FlairButton } from "@/components/FlairButton";
import { NotificationBell } from "@/components/NotificationBell";
import { ThemeToggle } from "@/components/ThemeToggle";
import { UserAvatar } from "@/components/UserAvatar";
import { DrawerLink, MobileDrawer, drawerItemClass, drawerItemStyle } from "@/components/ui/drawer";
import { avatarSrc, headerFirstName } from "@/lib/auth";
import { useScrollHide } from "@/lib/use-scroll-hide";

const portfolioUrl = (
  process.env.NEXT_PUBLIC_WPSEEMOL_URL || "https://www.wpseemol.site"
).replace(/\/+$/, "");

const navLinks = [
  { href: "/play/ai", label: "vs AI", hint: "Easy, medium or unbeatable" },
  { href: "/play/online", label: "Online", hint: "Challenge a friend" },
  { href: "/play/ai-channel", label: "AI Channel", hint: "Shared table vs the arena AI" },
  { href: "/friends", label: "Friends", hint: "Requests, invites, people" },
] as const;

const icon = (d: ReactNode) => (
  <svg viewBox="0 0 24 24" className="size-4.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    {d}
  </svg>
);

const NAV_ICONS: Record<string, ReactNode> = {
  "/play/ai": icon(<><rect x="5" y="8" width="14" height="11" rx="3" /><path d="M12 4v4M9 13h.01M15 13h.01" /></>),
  "/play/online": icon(<><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" /></>),
  "/play/ai-channel": icon(<><path d="M4 6h16v10H8l-4 4z" /><path d="M9 11h6" /></>),
  "/friends": icon(<><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14.5a6.5 6.5 0 0 1 3.5 5.5" /></>),
};

export function SiteHeader() {
  const { user, loading, logout } = useAuth();
  const pathname = usePathname() || "/";
  const [menuOpenAt, setMenuOpenAt] = useState<string | null>(null);
  const [accountOpenAt, setAccountOpenAt] = useState<string | null>(null);
  const menuOpen = menuOpenAt === pathname;
  const accountOpen = accountOpenAt === pathname;
  const setMenuOpen = (open: boolean) => setMenuOpenAt(open ? pathname : null);
  const setAccountOpen = (open: boolean) => setAccountOpenAt(open ? pathname : null);
  const accountId = useId();
  const headerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!accountOpen) return;
    const onPointer = (e: MouseEvent) => {
      if (!headerRef.current?.contains(e.target as Node)) setAccountOpenAt(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAccountOpenAt(null);
    };
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [accountOpen]);

  useEffect(() => {
    const close = () => {
      setMenuOpenAt(null);
      setAccountOpenAt(null);
    };
    window.addEventListener("resize", close);
    return () => window.removeEventListener("resize", close);
  }, []);

  const hidden = useScrollHide({ disabled: accountOpen || menuOpen });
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

        <nav className="flex min-w-0 items-center gap-1.5 sm:gap-2.5" aria-label="Main">
          {/* Desktop links */}
          <div className="mr-1 hidden items-center gap-4 lg:flex">
            {navLinks.map((l) => {
              const active = pathname === l.href || pathname.startsWith(`${l.href}/`);
              return (
                <Link
                  key={l.href}
                  href={l.href}
                  aria-current={active ? "page" : undefined}
                  className={`text-sm transition-colors ${
                    active ? "font-semibold text-brand-ink" : "text-muted hover:text-brand-ink"
                  }`}
                >
                  {l.label}
                </Link>
              );
            })}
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

          {loading ? (
            <span
              className="hidden h-10 w-24 animate-pulse rounded-full border border-line bg-elev lg:inline-flex"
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
                    setAccountOpen(!accountOpen);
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

          {/* Mobile menu toggle */}
          <button
            type="button"
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-line bg-elev text-body transition-colors hover:bg-surface lg:hidden"
            aria-expanded={menuOpen}
            aria-haspopup="dialog"
            aria-label="Open menu"
            onClick={() => {
              setAccountOpen(false);
              setMenuOpen(true);
            }}
          >
            <span className="burger" data-open={menuOpen || undefined} aria-hidden>
              <span />
              <span />
              <span />
            </span>
          </button>
        </nav>
      </div>

      <MobileDrawer
        open={menuOpen}
        onOpenChange={setMenuOpen}
        brand={
          <span className="flex items-center gap-2.5">
            <Image src="/icon-192.png" alt="" width={32} height={32} className="size-8 rounded-[0.6rem]" />
            <span className="min-w-0">
              <span className="block font-mono text-2xs uppercase tracking-[0.16em] text-muted">wpSeemol</span>
              <span className="block truncate font-display text-base leading-none text-body">Tic-Tac-Toe</span>
            </span>
          </span>
        }
        footer={
          loading ? (
            <span className="block h-14 animate-pulse rounded-2xl bg-surface" aria-hidden />
          ) : user ? (
            <div className={`grid gap-2 ${drawerItemClass}`} style={drawerItemStyle(navLinks.length + 2)}>
              <Link
                href="/account"
                onClick={() => setMenuOpen(false)}
                className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-3 transition-colors hover:border-brand-500/50"
              >
                <UserAvatar src={avatarSrc(user)} name={firstName} size={44} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-body">{firstName}</span>
                  <span className="block truncate text-xs text-muted">{user.email}</span>
                </span>
                <span className="text-xs font-semibold text-brand-ink">Account</span>
              </Link>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  void logout();
                }}
                className="h-11 rounded-xl border border-line text-sm font-semibold text-danger transition-colors hover:bg-surface"
              >
                Log out
              </button>
            </div>
          ) : (
            <div className={drawerItemClass} style={drawerItemStyle(navLinks.length + 2)}>
              <FlairButton href="/login" variant="primary" className="w-full" onClick={() => setMenuOpen(false)}>
                Sign in with Google
              </FlairButton>
            </div>
          )
        }
      >
        <p className="px-3 pb-2 font-mono text-2xs uppercase tracking-[0.16em] text-muted">Play</p>
        <div className="grid gap-1">
          {navLinks.map((l, i) => (
            <DrawerLink
              key={l.href}
              href={l.href}
              label={l.label}
              hint={l.hint}
              icon={NAV_ICONS[l.href]}
              index={i}
              active={pathname === l.href || pathname.startsWith(`${l.href}/`)}
              onNavigate={() => setMenuOpen(false)}
            />
          ))}
        </div>
        <p className="mt-5 px-3 pb-2 font-mono text-2xs uppercase tracking-[0.16em] text-muted">wpseemol</p>
        <div className="grid gap-1">
          <DrawerLink href={portfolioUrl} label="Portfolio site" hint="Seemol Chakroborti" index={navLinks.length} external />
          <DrawerLink href={`${portfolioUrl}/tools`} label="All tools" hint="Locate, Sudoku, Photoshop…" index={navLinks.length + 1} external />
        </div>
      </MobileDrawer>
    </header>
  );
}
