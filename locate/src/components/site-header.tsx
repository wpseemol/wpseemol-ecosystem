"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useAuth } from "@/components/AuthProvider";
import { useInboxUnseen } from "@/components/use-inbox-unseen";
import { FlairButton } from "@/components/flair-button";
import NotificationBell from "@/components/NotificationBell";
import UserAvatar from "@/components/UserAvatar";
import { getToken, headerFirstName } from "@/lib/auth";
import { wpseemolSiteUrl } from "@/lib/site";
import { ThemeToggle } from "./theme-toggle";
import { WpseemolMark } from "./wpseemol-mark";

function subscribeNoop() {
    return () => {};
}

function AuthSlotSkeleton({ expectUser }: { expectUser: boolean }) {
    if (expectUser) {
        return (
            <div
                className="flex items-center gap-2"
                aria-hidden
                aria-busy="true"
            >
                <span className="grid h-10 w-10 place-items-center rounded-xl border border-line bg-elev">
                    <span className="h-4 w-4 rounded-sm bg-line/80" />
                </span>
                <span className="hidden h-10 w-30 items-center gap-2 rounded-xl border border-line bg-elev py-1 pr-3 pl-1 sm:inline-flex">
                    <span className="h-7 w-7 rounded-full bg-line/80" />
                    <span className="h-2.5 flex-1 rounded bg-line/70" />
                </span>
            </div>
        );
    }
    return (
        <span
            className="hidden h-10 w-19 rounded-xl border border-line bg-elev sm:inline-block"
            aria-hidden
            aria-busy="true"
        />
    );
}

export function SiteHeader() {
    const { user, loading: authLoading } = useAuth();
    const unseen = useInboxUnseen();
    const [hidden, setHidden] = useState(false);
    // Client token for skeleton shape; server snapshot stays false (no hydration mismatch)
    const expectUser = useSyncExternalStore(
        subscribeNoop,
        () => Boolean(getToken()),
        () => false,
    );
    const lastY = useRef(0);
    const ticking = useRef(false);
    const siteHref = wpseemolSiteUrl();

    useEffect(() => {
        lastY.current = window.scrollY;

        const onScroll = () => {
            if (ticking.current) return;
            ticking.current = true;

            window.requestAnimationFrame(() => {
                const y = Math.max(0, window.scrollY);
                const delta = y - lastY.current;

                if (y < 24) {
                    setHidden(false);
                } else if (delta > 8) {
                    setHidden(true);
                } else if (delta < -8) {
                    setHidden(false);
                }

                lastY.current = y;
                ticking.current = false;
            });
        };

        window.addEventListener("scroll", onScroll, { passive: true });
        return () => window.removeEventListener("scroll", onScroll);
    }, []);

    return (
        <>
            <div
                aria-hidden
                className="shrink-0 h-14 pt-[env(safe-area-inset-top)] sm:h-16"
            />

            <header
                className={`fixed inset-x-0 top-0 z-1100 border-b border-line bg-ink pt-[env(safe-area-inset-top)] transition-transform duration-300 ease-(--ease-fluid) will-change-transform ${
                    hidden
                        ? "-translate-y-full pointer-events-none"
                        : "translate-y-0 pointer-events-auto"
                }`}
            >
                <div className="shell flex h-14 items-center justify-between gap-3 px-3 sm:h-16 sm:px-6 xl:px-10">
                    <Link href="/" className="flex min-w-0 items-center gap-2.5">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                            src="/icons/icon-192.png"
                            alt=""
                            width={32}
                            height={32}
                            className="h-8 w-8 shrink-0 rounded-[0.6rem] lg:hidden"
                        />
                        <span className="min-w-0">
                            <span className="block font-mono text-2xs uppercase tracking-[0.16em] text-muted">
                                wpSeemol
                            </span>
                            <span className="block truncate font-display text-base leading-none text-body sm:text-xl">
                                Locate
                            </span>
                        </span>
                    </Link>
                    <div className="flex shrink-0 items-center gap-2">
                        <Link
                            href="/get-location"
                            className="hidden h-10 items-center rounded-xl border border-line bg-elev px-3 font-mono text-2xs uppercase tracking-[0.12em] text-muted transition-colors hover:text-brand-ink lg:inline-flex"
                        >
                            Locate me
                        </Link>
                        <Link
                            href="/places"
                            className="hidden h-10 items-center gap-1.5 rounded-xl border border-line bg-elev px-3 font-mono text-2xs uppercase tracking-[0.12em] text-muted transition-colors hover:text-brand-ink lg:inline-flex"
                        >
                            Saved
                            {unseen > 0 ? (
                                <span className="rounded-full bg-danger px-1.5 font-sans text-[10px] leading-4 font-bold text-white normal-case tracking-normal">
                                    {unseen > 9 ? "9+" : unseen}
                                </span>
                            ) : null}
                        </Link>
                        <a
                            href={siteHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="hidden h-10 items-center gap-1.5 rounded-xl border border-line bg-elev px-3 font-mono text-2xs uppercase tracking-[0.12em] text-muted transition-colors hover:text-brand-ink sm:inline-flex"
                        >
                            <WpseemolMark className="h-4 w-4 text-brand-ink" />
                            wpseemol
                        </a>
                        <a
                            href={`${siteHref}/tools`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="hidden h-10 items-center rounded-xl border border-line bg-elev px-2.5 font-mono text-2xs uppercase tracking-[0.12em] text-muted transition-colors hover:text-brand-ink sm:inline-flex sm:px-3"
                        >
                            Tools
                        </a>
                        {!authLoading && !user ? <ThemeToggle /> : null}
                        {authLoading ? (
                            <AuthSlotSkeleton expectUser={expectUser} />
                        ) : user ? (
                            <div className="flex items-center gap-2">
                                <NotificationBell user={user} />
                                <Link
                                    href="/account"
                                    className="hidden items-center gap-2 rounded-xl border border-line bg-elev py-1 pr-3 pl-1 text-sm font-medium sm:inline-flex"
                                    aria-label={`Account — ${headerFirstName(user)}`}
                                >
                                    <UserAvatar
                                        src={user.image}
                                        name={headerFirstName(user)}
                                        size={28}
                                    />
                                    <span className="max-w-28 truncate">
                                        {headerFirstName(user)}
                                    </span>
                                </Link>
                                <Link
                                    href="/account"
                                    className="grid h-10 w-10 place-items-center overflow-hidden rounded-xl border border-line bg-elev sm:hidden"
                                    aria-label={`Account — ${headerFirstName(user)}`}
                                >
                                    <UserAvatar
                                        src={user.image}
                                        name={headerFirstName(user)}
                                        size={40}
                                        className="rounded-xl"
                                    />
                                </Link>
                            </div>
                        ) : (
                            <span className="hidden lg:contents">
                                <FlairButton
                                    href="/login"
                                    variant="ghost"
                                    className="px-3! py-2! text-sm! sm:px-3.5!"
                                >
                                    Login
                                </FlairButton>
                            </span>
                        )}
                    </div>
                </div>
            </header>
        </>
    );
}
