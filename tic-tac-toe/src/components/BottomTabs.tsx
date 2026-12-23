"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { useAuth } from "@/components/AuthProvider";
import { UserAvatar } from "@/components/UserAvatar";
import { avatarSrc, headerFirstName } from "@/lib/auth";
import { useScrollHide } from "@/lib/use-scroll-hide";
import { cn } from "@/lib/utils";

type Tab = { href: string; label: string; icon: ReactNode; match: (p: string) => boolean };

const stroke = { fill: "none", stroke: "currentColor", strokeWidth: 1.9, strokeLinecap: "round", strokeLinejoin: "round" } as const;

const TABS: Tab[] = [
  {
    href: "/",
    label: "Home",
    match: (p) => p === "/",
    icon: (
      <svg viewBox="0 0 24 24" className="size-5.5" aria-hidden {...stroke}>
        <path d="M3 10.5 12 3l9 7.5" />
        <path d="M5 9.5V20h5v-6h4v6h5V9.5" />
      </svg>
    ),
  },
  {
    href: "/play/ai",
    label: "vs AI",
    match: (p) => p.startsWith("/play/ai") && !p.startsWith("/play/ai-channel"),
    icon: (
      <svg viewBox="0 0 24 24" className="size-5.5" aria-hidden {...stroke}>
        <rect x="4" y="7" width="16" height="12" rx="3" />
        <path d="M12 7V4M9 12h.01M15 12h.01M9.5 15.5h5" />
      </svg>
    ),
  },
  {
    href: "/play/online",
    label: "Online",
    match: (p) => p.startsWith("/play/online") || p.startsWith("/game/") || p.startsWith("/invite/"),
    icon: (
      <svg viewBox="0 0 24 24" className="size-5.5" aria-hidden {...stroke}>
        <path d="M5 5l5 5M10 5l-5 5" />
        <circle cx="16.5" cy="16.5" r="3" />
        <path d="M14 4h6v6M4 14v6h6" />
      </svg>
    ),
  },
  {
    href: "/friends",
    label: "Friends",
    match: (p) => p.startsWith("/friends"),
    icon: (
      <svg viewBox="0 0 24 24" className="size-5.5" aria-hidden {...stroke}>
        <circle cx="9" cy="8" r="3.2" />
        <path d="M3.5 19a5.5 5.5 0 0 1 11 0" />
        <path d="M16 5.2a3 3 0 0 1 0 5.6M17.5 14.2A5.5 5.5 0 0 1 20.5 19" />
      </svg>
    ),
  },
];

/** Phone / tablet app tab bar (hidden from `lg`). */
export function BottomTabs() {
  const pathname = usePathname() || "/";
  const { user, loading } = useAuth();
  const meActive = pathname.startsWith("/account") || pathname.startsWith("/login");
  const hidden = useScrollHide();

  return (
    <nav aria-label="App" data-hidden={hidden || undefined} className="app-tabs lg:hidden">
      <ul className="mx-auto grid max-w-lg grid-cols-5 px-2">
        {TABS.map((t) => {
          const active = t.match(pathname);
          return (
            <li key={t.href}>
              <Link href={t.href} aria-current={active ? "page" : undefined} className="app-tab" data-active={active || undefined}>
                <span className="app-tab-icon">{t.icon}</span>
                <span className="app-tab-label">{t.label}</span>
              </Link>
            </li>
          );
        })}
        <li>
          <Link
            href={user ? "/account" : "/login"}
            aria-current={meActive ? "page" : undefined}
            className="app-tab"
            data-active={meActive || undefined}
          >
            <span className="app-tab-icon">
              {user ? (
                <span className={cn("rounded-full ring-2 transition-colors", meActive ? "ring-brand-500" : "ring-transparent")}>
                  <UserAvatar src={avatarSrc(user)} name={headerFirstName(user)} size={24} />
                </span>
              ) : (
                <svg viewBox="0 0 24 24" className="size-5.5" aria-hidden {...stroke}>
                  <circle cx="12" cy="8.5" r="3.5" />
                  <path d="M5 20a7 7 0 0 1 14 0" />
                </svg>
              )}
            </span>
            <span className="app-tab-label">{loading ? "…" : user ? "Me" : "Sign in"}</span>
          </Link>
        </li>
      </ul>
    </nav>
  );
}
