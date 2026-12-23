"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSyncExternalStore, type ComponentType, type SVGProps } from "react";
import { useAuth } from "@/components/AuthProvider";
import { UserAvatar } from "@/components/UserAvatar";
import { IconBook, IconHome, IconPlay, IconUser } from "@/components/sudoku/icons";
import { avatarSrc, headerFirstName } from "@/lib/auth";

type Tab = {
  href: string;
  label: string;
  Icon: ComponentType<SVGProps<SVGSVGElement>>;
  match: (path: string, hash: string) => boolean;
};

// Next's router uses pushState for hash links, which fires no hashchange — re-read after clicks too.
function subscribeHash(cb: () => void) {
  const later = () => window.setTimeout(cb, 0);
  window.addEventListener("hashchange", cb);
  window.addEventListener("popstate", cb);
  document.addEventListener("click", later);
  return () => {
    window.removeEventListener("hashchange", cb);
    window.removeEventListener("popstate", cb);
    document.removeEventListener("click", later);
  };
}

export function MobileTabBar() {
  const pathname = usePathname();
  const { user } = useAuth();
  const hash = useSyncExternalStore(
    subscribeHash,
    () => window.location.hash,
    () => "",
  );

  if (pathname.startsWith("/login")) return null;

  const tabs: Tab[] = [
    {
      href: "/",
      label: "Home",
      Icon: IconHome,
      match: (p, h) => p === "/" && h !== "#how-to-play",
    },
    { href: "/play", label: "Play", Icon: IconPlay, match: (p) => p.startsWith("/play") },
    {
      href: "/#how-to-play",
      label: "Guide",
      Icon: IconBook,
      match: (p, h) => p === "/" && h === "#how-to-play",
    },
    {
      href: user ? "/account" : "/login",
      label: user ? "Me" : "Sign in",
      Icon: IconUser,
      match: (p) => p.startsWith("/account") || p.startsWith("/profile"),
    },
  ];

  return (
    <>
      <div aria-hidden className="app-tabbar-space lg:hidden" />
      <nav
        aria-label="App"
        className="app-tabbar fixed inset-x-0 bottom-0 z-40 border-t border-line lg:hidden"
      >
        <ul className="mx-auto grid h-(--tabbar-h) max-w-lg grid-cols-4 px-2">
          {tabs.map(({ href, label, Icon, match }) => {
            const active = match(pathname, hash);
            const isMe = href === "/account" && user;
            return (
              <li key={label} className="flex">
                <Link
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={`group relative flex flex-1 flex-col items-center justify-center gap-1 text-2xs font-semibold transition-colors active:scale-95 ${
                    active ? "text-brand-ink" : "text-muted"
                  }`}
                >
                  <span
                    className={`grid h-8 w-14 place-items-center rounded-full transition-all duration-300 ${
                      active ? "bg-brand/15" : "group-active:bg-surface"
                    }`}
                  >
                    {isMe ? (
                      <span
                        className={`rounded-full ring-2 ${active ? "ring-brand" : "ring-transparent"}`}
                      >
                        <UserAvatar
                          src={avatarSrc(user)}
                          name={headerFirstName(user)}
                          size={24}
                        />
                      </span>
                    ) : (
                      <Icon className="size-5.5" />
                    )}
                  </span>
                  {label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}
