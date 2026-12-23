"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import ThemeToggle from "./ThemeToggle";
import Logo from "./Logo";
import FlairButton from "./FlairButton";
import NotificationBell from "./NotificationBell";
import UserAvatar from "./UserAvatar";
import { useAuth } from "./AuthProvider";
import { MenuIcon } from "./Icons";
import { DrawerLink, MobileDrawer, drawerItemClass, drawerItemStyle } from "./ui/drawer";
import { getToken, headerFirstName } from "@/lib/auth";

function AuthSlotSkeleton({ expectUser }: { expectUser: boolean }) {
    if (expectUser) {
        return (
            <div
                className="flex items-center gap-2"
                aria-hidden
                aria-busy="true"
            >
                <span className="grid h-10 w-10 place-items-center rounded-full border bg-elev">
                    <span className="h-4 w-4 rounded-sm bg-line/80" />
                </span>
                <span className="hidden h-9 w-30 items-center gap-2 rounded-full border bg-elev py-1 pr-3 pl-1 sm:inline-flex">
                    <span className="h-7 w-7 rounded-full bg-line/80" />
                    <span className="h-2.5 flex-1 rounded bg-line/70" />
                </span>
            </div>
        );
    }
    return (
        <span
            className="hidden h-10 w-19 rounded-full border bg-elev sm:inline-block"
            aria-hidden
            aria-busy="true"
        />
    );
}

const LINKS = [
    { href: "/tools", label: "Tools", route: "/tools", hint: "Free apps I built" },
    { href: "/about", label: "About", route: "/about", hint: "Who I am, how I work" },
    { href: "/services", label: "Services", route: "/services", hint: "Web apps, SaaS, Shopify" },
    { href: "/projects", label: "Projects", route: "/projects", hint: "Case studies and work" },
    { href: "/contact", label: "Contact", route: "/contact", hint: "Start a project" },
];

const drawerIcon = (d: React.ReactNode) => (
    <svg
        viewBox="0 0 24 24"
        className="size-4.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
    >
        {d}
    </svg>
);

const LINK_ICONS: Record<string, React.ReactNode> = {
    "/tools": drawerIcon(
        <>
            <rect x="4" y="4" width="7" height="7" rx="1.5" />
            <rect x="13" y="4" width="7" height="7" rx="1.5" />
            <rect x="4" y="13" width="7" height="7" rx="1.5" />
            <rect x="13" y="13" width="7" height="7" rx="1.5" />
        </>,
    ),
    "/about": drawerIcon(
        <>
            <circle cx="12" cy="8" r="4" />
            <path d="M4 21a8 8 0 0 1 16 0" />
        </>,
    ),
    "/services": drawerIcon(<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.5-.5-.5-2.5z" />),
    "/projects": drawerIcon(
        <>
            <path d="M3 7h18v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z" />
            <path d="M8 7V5a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2" />
        </>,
    ),
    "/contact": drawerIcon(
        <>
            <rect x="3" y="5" width="18" height="14" rx="2.5" />
            <path d="m4 7 8 6 8-6" />
        </>,
    ),
};

export default function Nav() {
    const pathname = usePathname();
    const { user, loading: authLoading, logout } = useAuth();
    const [atTop, setAtTop] = useState(true);
    const [navVisible, setNavVisible] = useState(true);
    const [open, setOpen] = useState(false);
    /** Prefer logged-in skeleton when a token exists (avoids Login → account blink). */
    const [expectUser, setExpectUser] = useState(false);
    const headerRef = useRef<HTMLElement>(null);
    const barRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        setExpectUser(Boolean(getToken()));
    }, []);
    const atTopRef = useRef(true);
    const visibleRef = useRef(true);
    const lastYRef = useRef(0);

    useEffect(() => {
        // Progress bar is written straight to the DOM instead of through React
        // state — re-rendering the whole header on every scroll frame is the
        // single most common cause of a janky sticky nav.
        // Show at top + while scrolling up (return to top). Hide on scroll down.
        // Poll on the GSAP ticker so Lenis smooth-scroll still updates the header.
        const readY = () =>
            window.scrollY || document.documentElement.scrollTop || 0;

        const onScroll = () => {
            const y = readY();
            const top = y <= 24;
            const dy = y - lastYRef.current;
            lastYRef.current = y;

            if (top !== atTopRef.current) {
                atTopRef.current = top;
                setAtTop(top);
            }

            let nextVisible = visibleRef.current;
            if (top) nextVisible = true;
            else if (dy < -4) nextVisible = true; // scrolling toward top
            else if (dy > 4) nextVisible = false; // scrolling down

            if (nextVisible !== visibleRef.current) {
                visibleRef.current = nextVisible;
                setNavVisible(nextVisible);
            }

            const max =
                document.documentElement.scrollHeight - window.innerHeight;
            const p = max > 0 ? Math.min(y / max, 1) : 0;
            if (barRef.current) barRef.current.style.transform = `scaleX(${p})`;
        };

        lastYRef.current = readY();
        onScroll();
        window.addEventListener("scroll", onScroll, { passive: true });
        gsap.ticker.add(onScroll);
        return () => {
            window.removeEventListener("scroll", onScroll);
            gsap.ticker.remove(onScroll);
        };
    }, []);

    // Animate hide / show only — visibility rules above stay untouched.
    useEffect(() => {
        const el = headerRef.current;
        if (!el) return;
        const show = open || navVisible;
        const reduced = window.matchMedia(
            "(prefers-reduced-motion: reduce)",
        ).matches;

        gsap.to(el, {
            yPercent: show ? 0 : -100,
            autoAlpha: show ? 1 : 0,
            duration: reduced ? 0 : show ? 0.45 : 0.32,
            ease: show ? "power3.out" : "power2.in",
            overwrite: "auto",
        });
    }, [navVisible, open]);

    useEffect(() => setOpen(false), [pathname]);


    return (
        <>
            <a
                href="#main"
                className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-110 focus:rounded-full focus:bg-brand-500 focus:px-5 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
            >
                Skip to content
            </a>

            <header
                ref={headerRef}
                className={`fixed inset-x-0 top-0 z-50 will-change-transform transition duration-500 ${
                    open || (navVisible && !atTop)
                        ? "border-b bg-ink"
                        : "border-b border-transparent"
                }`}
                style={{ transitionTimingFunction: "var(--ease-fluid)" }}
            >
                <nav
                    className="shell flex h-17 items-center justify-between gap-4"
                    aria-label="Primary"
                >
                    <Link
                        href="/"
                        aria-label="wpseemol — Seemol Chakroborti, home"
                        className="shrink-0"
                    >
                        <Logo size="sm" withName />
                    </Link>

                    <ul className="hidden items-center gap-1 md:flex">
                        {LINKS.map((l) => {
                            const active =
                                pathname === l.href ||
                                (l.href !== "/" &&
                                    pathname.startsWith(`${l.href}/`));
                            return (
                                <li key={l.href}>
                                    <Link
                                        href={l.href}
                                        aria-current={
                                            active ? "page" : undefined
                                        }
                                        className={`relative rounded-full px-3.5 py-2 text-sm font-medium transition-colors duration-200 ${
                                            active
                                                ? "text-body"
                                                : "text-muted hover:text-body"
                                        }`}
                                    >
                                        {l.label}
                                        <span
                                            className="absolute inset-x-3 -bottom-px h-px origin-left transition-transform duration-500"
                                            style={{
                                                background: "var(--grad)",
                                                transform: active
                                                    ? "scaleX(1)"
                                                    : "scaleX(0)",
                                                transitionTimingFunction:
                                                    "var(--ease-fluid)",
                                            }}
                                        />
                                    </Link>
                                </li>
                            );
                        })}
                    </ul>

                    <div className="flex items-center gap-2">
                        {!authLoading && !user ? <ThemeToggle /> : null}
                        {authLoading ? (
                            <AuthSlotSkeleton expectUser={expectUser} />
                        ) : user ? (
                            <div className="auth-slot-enter flex items-center gap-2">
                                <NotificationBell user={user} />
                                <Link
                                    href="/account"
                                    className="hidden items-center gap-2 rounded-full border bg-elev py-1 pr-3 pl-1 text-sm font-medium sm:inline-flex"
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
                                    className="grid h-10 w-10 place-items-center overflow-hidden rounded-full border bg-elev sm:hidden"
                                    aria-label={`Account — ${headerFirstName(user)}`}
                                >
                                    <UserAvatar
                                        src={user.image}
                                        name={headerFirstName(user)}
                                        size={40}
                                    />
                                </Link>
                            </div>
                        ) : (
                            <span className="auth-slot-enter hidden sm:inline-block">
                                <FlairButton
                                    href="/login"
                                    variant="ghost"
                                    className="px-3.5! py-2! text-sm!"
                                >
                                    Login
                                </FlairButton>
                            </span>
                        )}
                        <span className="hidden sm:inline-block">
                            <FlairButton
                                href="/contact"
                                variant="primary"
                                className="px-5! py-2.5!"
                            >
                                Hire me
                            </FlairButton>
                        </span>
                        <button
                            type="button"
                            onClick={() => setOpen(true)}
                            aria-expanded={open}
                            aria-haspopup="dialog"
                            aria-label="Open menu"
                            className="grid h-10 w-10 place-items-center rounded-full border bg-elev md:hidden"
                        >
                            <MenuIcon />
                        </button>
                    </div>
                </nav>

                {/* Reading progress — doubles as the header's bottom rule. */}
                <div
                    ref={barRef}
                    className="h-px origin-left scale-x-0"
                    style={{ background: "var(--grad)" }}
                />
            </header>

            <MobileDrawer
                open={open}
                onOpenChange={setOpen}
                brand={<Logo size="sm" withName />}
                footer={
                    <div
                        className={`grid gap-2.5 ${drawerItemClass}`}
                        style={drawerItemStyle(LINKS.length + 1)}
                    >
                        {authLoading ? (
                            <span
                                className="block h-14 animate-pulse rounded-2xl bg-surface"
                                aria-hidden
                            />
                        ) : user ? (
                            <div className="flex items-center gap-2">
                                <Link
                                    href="/account"
                                    onClick={() => setOpen(false)}
                                    className="flex min-w-0 flex-1 items-center gap-3 rounded-2xl border bg-surface p-2.5 transition-colors hover:border-brand-500/50"
                                >
                                    <UserAvatar
                                        src={user.image}
                                        name={headerFirstName(user)}
                                        size={40}
                                    />
                                    <span className="min-w-0 flex-1">
                                        <span className="block truncate text-sm font-semibold">
                                            {headerFirstName(user)}
                                        </span>
                                        <span className="block truncate text-xs text-muted">
                                            {user.email}
                                        </span>
                                    </span>
                                </Link>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setOpen(false);
                                        void logout();
                                    }}
                                    className="h-12 shrink-0 rounded-2xl border px-3.5 text-sm font-semibold text-danger transition-colors hover:bg-surface"
                                >
                                    Log out
                                </button>
                            </div>
                        ) : (
                            <Link
                                href="/login"
                                onClick={() => setOpen(false)}
                                className="flex h-12 items-center justify-center rounded-2xl border text-sm font-semibold transition-colors hover:bg-surface"
                            >
                                Login
                            </Link>
                        )}
                        <FlairButton
                            href="/contact"
                            variant="primary"
                            className="w-full"
                        >
                            Hire me
                        </FlairButton>
                    </div>
                }
            >
                <p className="px-3 pb-2 font-mono text-2xs uppercase text-muted">
                    Menu
                </p>
                <div className="grid gap-1">
                    {LINKS.map((l, i) => (
                        <DrawerLink
                            key={l.href}
                            href={l.href}
                            label={l.label}
                            hint={l.hint}
                            icon={LINK_ICONS[l.href]}
                            index={i}
                            active={
                                pathname === l.href ||
                                pathname.startsWith(`${l.href}/`)
                            }
                            onNavigate={() => setOpen(false)}
                        />
                    ))}
                </div>
                {!authLoading && user ? null : (
                    <div
                        className={`mt-5 flex items-center justify-between rounded-xl border px-3 py-2.5 ${drawerItemClass}`}
                        style={drawerItemStyle(LINKS.length)}
                    >
                        <span className="text-sm text-muted">Theme</span>
                        <ThemeToggle />
                    </div>
                )}
            </MobileDrawer>
        </>
    );
}
