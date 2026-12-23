"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { useAuth } from "@/components/AuthProvider";
import UserAvatar from "@/components/UserAvatar";
import { headerFirstName } from "@/lib/auth";
import { requestLocate, useLocateBusy } from "@/lib/locate-bus";

function HomeIcon() {
    return (
        <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M3 10.5 12 3l9 7.5" />
            <path d="M5 9.5V20a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1V9.5" />
        </svg>
    );
}

function UserIcon() {
    return (
        <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
            <circle cx="12" cy="8" r="4" />
            <path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" />
        </svg>
    );
}

function CrosshairIcon() {
    return (
        <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
            <circle cx="12" cy="12" r="7" />
            <circle cx="12" cy="12" r="2.5" fill="currentColor" stroke="none" />
            <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
        </svg>
    );
}

const TAB =
    "flex flex-1 flex-col items-center justify-center gap-1 pt-2 pb-1.5 text-[11px] font-medium transition-colors";

/**
 * App-style bottom navigation for phones: Home · Locate (raised action) · Account.
 * Sets --gads-bottom-offset so the shared ad banner sits above it.
 */
export function MobileTabBar() {
    const pathname = usePathname();
    const router = useRouter();
    const { user } = useAuth();
    const busy = useLocateBusy();
    const barRef = useRef<HTMLElement>(null);

    useEffect(() => {
        const bar = barRef.current;
        if (!bar) return;
        const root = document.documentElement;
        const ro = new ResizeObserver(() => {
            const h = bar.getBoundingClientRect().height;
            root.style.setProperty("--gads-bottom-offset", `${Math.ceil(h)}px`);
        });
        ro.observe(bar);
        return () => {
            ro.disconnect();
            root.style.removeProperty("--gads-bottom-offset");
        };
    }, []);

    const onTool = pathname === "/get-location";
    const accountHref = user ? "/account" : "/login";
    const onAccount = pathname.startsWith("/account") || pathname.startsWith("/login");

    function onLocate() {
        requestLocate();
        if (!onTool) router.push("/get-location");
    }

    return (
        <nav
            ref={barRef}
            aria-label="App"
            className="fixed inset-x-0 bottom-0 z-1000 border-t border-line bg-elev/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden"
        >
            <div className="mx-auto flex max-w-md items-end px-4">
                <Link
                    href="/"
                    className={`${TAB} ${pathname === "/" ? "text-brand-ink" : "text-muted"}`}
                    aria-current={pathname === "/" ? "page" : undefined}
                >
                    <HomeIcon />
                    Home
                </Link>

                <div className="flex flex-1 flex-col items-center pb-1.5">
                    <button
                        type="button"
                        onClick={onLocate}
                        disabled={busy}
                        aria-label={busy ? "Finding your location" : "Find my location"}
                        className="-mt-6 grid h-15 w-15 place-items-center rounded-full bg-brand-600 text-white shadow-[0_8px_24px_rgba(27,99,255,0.45)] ring-4 ring-ink transition-transform active:scale-95 disabled:opacity-90"
                    >
                        {busy ? (
                            <span className="h-6 w-6 animate-spin rounded-full border-[2.5px] border-white border-t-transparent" aria-hidden />
                        ) : (
                            <CrosshairIcon />
                        )}
                    </button>
                    <span className={`mt-1 text-[11px] font-medium ${onTool ? "text-brand-ink" : "text-muted"}`}>
                        {busy ? "Finding…" : "Locate"}
                    </span>
                </div>

                <Link
                    href={accountHref}
                    className={`${TAB} ${onAccount ? "text-brand-ink" : "text-muted"}`}
                    aria-current={onAccount ? "page" : undefined}
                >
                    {user ? (
                        <UserAvatar src={user.image} name={headerFirstName(user)} size={24} />
                    ) : (
                        <UserIcon />
                    )}
                    {user ? "Account" : "Login"}
                </Link>
            </div>
        </nav>
    );
}
