"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { useInboxUnseen } from "@/components/use-inbox-unseen";
import UserAvatar from "@/components/UserAvatar";
import { headerFirstName } from "@/lib/auth";
import { requestLocate, useLocateBusy } from "@/lib/locate-bus";
import { wpseemolSiteUrl } from "@/lib/site";

function HomeIcon() {
    return (
        <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M3 10.5 12 3l9 7.5" />
            <path d="M5 9.5V20a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1V9.5" />
        </svg>
    );
}

function ToolsIcon() {
    return (
        <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <rect x="3.5" y="3.5" width="7" height="7" rx="2" />
            <rect x="13.5" y="3.5" width="7" height="7" rx="2" />
            <rect x="3.5" y="13.5" width="7" height="7" rx="2" />
            <path d="M17 13.5v7M13.5 17h7" />
        </svg>
    );
}

function BookmarkIcon() {
    return (
        <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11Z" />
            <path d="m9.6 9.8 1.7 1.7 3.2-3.2" />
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
    "flex flex-1 flex-col items-center justify-center gap-1 pt-2 pb-1.5 text-2xs font-medium transition-colors";

/**
 * App-style bottom navigation for phones: Home · Tools · Locate (raised action) · Saved · Account.
 * Sets --gads-bottom-offset so the shared ad banner sits above it.
 */
export function MobileTabBar() {
    const pathname = usePathname();
    const router = useRouter();
    const { user } = useAuth();
    const busy = useLocateBusy();
    const unseen = useInboxUnseen();
    const barRef = useRef<HTMLElement>(null);
    const [hidden, setHidden] = useState(false);
    const lastY = useRef(0);

    useEffect(() => {
        lastY.current = window.scrollY;
        let frame = 0;
        const onScroll = () => {
            if (frame) return;
            frame = window.requestAnimationFrame(() => {
                frame = 0;
                const y = Math.max(0, window.scrollY);
                const dy = y - lastY.current;
                if (y < 24) setHidden(false);
                else if (dy > 6) setHidden(true);
                else if (dy < -6) setHidden(false);
                lastY.current = y;
            });
        };
        window.addEventListener("scroll", onScroll, { passive: true });
        return () => {
            window.removeEventListener("scroll", onScroll);
            window.cancelAnimationFrame(frame);
        };
    }, []);

    useEffect(() => {
        const bar = barRef.current;
        if (!bar) return;
        const root = document.documentElement;
        const sync = () => {
            const h = hidden ? 0 : bar.offsetHeight;
            root.style.setProperty("--gads-bottom-offset", `${Math.ceil(h)}px`);
        };
        sync();
        const ro = new ResizeObserver(sync);
        ro.observe(bar);
        return () => {
            ro.disconnect();
            root.style.removeProperty("--gads-bottom-offset");
        };
    }, [hidden]);

    const onTool = pathname === "/get-location";
    const accountHref = user ? "/account" : "/login";
    const onAccount = pathname.startsWith("/account") || pathname.startsWith("/login");
    const onPlaces = pathname.startsWith("/places");

    function onLocate() {
        requestLocate();
        if (!onTool) router.push("/get-location");
    }

    return (
        <nav
            ref={barRef}
            aria-label="App"
            className={`fixed inset-x-0 bottom-0 z-1000 border-t border-line bg-elev/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md transition-transform duration-300 ease-(--ease-fluid) motion-reduce:transition-none lg:hidden ${
                hidden
                    ? "pointer-events-none translate-y-[calc(100%+2rem)]"
                    : "translate-y-0"
            }`}
        >
            <div className="mx-auto flex max-w-md items-end px-1">
                <Link
                    href="/"
                    className={`${TAB} ${pathname === "/" ? "text-brand-ink" : "text-muted"}`}
                    aria-current={pathname === "/" ? "page" : undefined}
                >
                    <HomeIcon />
                    Home
                </Link>
                <a
                    href={`${wpseemolSiteUrl()}/tools`}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="More wpseemol tools"
                    className={`${TAB} text-muted`}
                >
                    <ToolsIcon />
                    Tools
                </a>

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
                    <span className={`mt-1 text-2xs font-medium ${onTool ? "text-brand-ink" : "text-muted"}`}>
                        {busy ? "Finding…" : "Locate"}
                    </span>
                </div>

                <Link
                    href="/places"
                    className={`${TAB} ${onPlaces ? "text-brand-ink" : "text-muted"}`}
                    aria-current={onPlaces ? "page" : undefined}
                >
                    <span className="relative">
                        <BookmarkIcon />
                        {unseen > 0 ? (
                            <span className="absolute -top-1.5 -right-2.5 min-w-4 rounded-full bg-danger px-1 text-center text-[10px] leading-4 font-bold text-white ring-2 ring-elev">
                                {unseen > 9 ? "9+" : unseen}
                            </span>
                        ) : null}
                    </span>
                    Saved
                </Link>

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
