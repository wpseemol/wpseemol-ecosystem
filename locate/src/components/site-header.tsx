"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { useAuth } from "@/components/AuthProvider";
import { useInboxUnseen } from "@/components/use-inbox-unseen";
import { FlairButton } from "@/components/flair-button";
import NotificationBell from "@/components/NotificationBell";
import UserAvatar from "@/components/UserAvatar";
import { DrawerLink, MobileDrawer, drawerItemClass, drawerItemStyle } from "@/components/ui/drawer";
import { getToken, headerFirstName } from "@/lib/auth";
import { wpseemolSiteUrl } from "@/lib/site";
import { ThemeToggle } from "./theme-toggle";
import { WpseemolMark } from "./wpseemol-mark";

const icon = (d: ReactNode) => (
    <svg viewBox="0 0 24 24" className="size-4.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        {d}
    </svg>
);

const NAV = [
    { href: "/", label: "Home", hint: "What Locate does", icon: icon(<path d="M4 11 12 4l8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z" />) },
    { href: "/get-location", label: "Locate me", hint: "GPS, address and share link", icon: icon(<><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3" /><circle cx="12" cy="12" r="7" /></>) },
    { href: "/places", label: "Saved places", hint: "Your pins and shared places", icon: icon(<path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21zM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z" />) },
    { href: "/account", label: "Account", hint: "Profile, privacy, friends", icon: icon(<><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>) },
] as const;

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
    const { user, loading: authLoading, logout } = useAuth();
    const pathname = usePathname();
    const [menuOpen, setMenuOpen] = useState(false);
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

    const [menuPath, setMenuPath] = useState(pathname);
    if (menuPath !== pathname) {
        setMenuPath(pathname);
        setMenuOpen(false);
    }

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
                <div className="shell flex h-14 items-center justify-between gap-3 sm:h-16">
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
                        <button
                            type="button"
                            onClick={() => setMenuOpen(true)}
                            aria-expanded={menuOpen}
                            aria-haspopup="dialog"
                            aria-label="Open menu"
                            className="grid h-10 w-10 place-items-center rounded-xl border border-line bg-elev text-body transition-colors hover:bg-surface lg:hidden"
                        >
                            <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden>
                                <path d="M4 7h16M4 12h16M4 17h10" />
                            </svg>
                        </button>
                    </div>
                </div>
            </header>

            <MobileDrawer
                open={menuOpen}
                onOpenChange={setMenuOpen}
                brand={
                    <span className="flex items-center gap-2.5">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src="/icons/icon-192.png" alt="" width={32} height={32} className="size-8 rounded-[0.6rem]" />
                        <span className="min-w-0">
                            <span className="block font-mono text-2xs uppercase tracking-[0.16em] text-muted">wpSeemol</span>
                            <span className="block truncate font-display text-base leading-none text-body">Locate</span>
                        </span>
                    </span>
                }
                footer={
                    authLoading ? (
                        <span className="block h-14 animate-pulse rounded-2xl bg-surface" aria-hidden />
                    ) : user ? (
                        <div className={`grid gap-2 ${drawerItemClass}`} style={drawerItemStyle(NAV.length + 2)}>
                            <Link
                                href="/account"
                                onClick={() => setMenuOpen(false)}
                                className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-3 transition-colors hover:border-brand-500/50"
                            >
                                <UserAvatar src={user.image} name={headerFirstName(user)} size={44} />
                                <span className="min-w-0 flex-1">
                                    <span className="block truncate text-sm font-semibold text-body">{headerFirstName(user)}</span>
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
                        <div className={drawerItemClass} style={drawerItemStyle(NAV.length + 2)}>
                            <FlairButton href="/login" variant="primary" className="w-full">
                                Sign in with Google
                            </FlairButton>
                        </div>
                    )
                }
            >
                <p className="px-3 pb-2 font-mono text-2xs uppercase tracking-[0.16em] text-muted">Locate</p>
                <div className="grid gap-1">
                    {NAV.map((l, i) => (
                        <DrawerLink
                            key={l.href}
                            href={l.href}
                            label={l.label}
                            hint={l.hint}
                            icon={l.icon}
                            index={i}
                            active={l.href === "/" ? pathname === "/" : pathname === l.href || pathname.startsWith(`${l.href}/`)}
                            badge={
                                l.href === "/places" && unseen > 0 ? (
                                    <span className="rounded-full bg-danger px-1.5 text-2xs leading-4 font-bold text-white">
                                        {unseen > 9 ? "9+" : unseen}
                                    </span>
                                ) : undefined
                            }
                            onNavigate={() => setMenuOpen(false)}
                        />
                    ))}
                </div>
                <p className="mt-5 px-3 pb-2 font-mono text-2xs uppercase tracking-[0.16em] text-muted">wpseemol</p>
                <div className="grid gap-1">
                    <DrawerLink href={siteHref} label="Portfolio site" hint="Seemol Chakroborti" index={NAV.length} external />
                    <DrawerLink href={`${siteHref}/tools`} label="All tools" hint="Tic-Tac-Toe, Sudoku, wpSketch…" index={NAV.length + 1} external />
                </div>
            </MobileDrawer>
        </>
    );
}
