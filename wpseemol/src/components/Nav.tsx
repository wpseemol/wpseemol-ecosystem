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
import { CloseIcon, MenuIcon } from "./Icons";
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
                <span className="hidden h-9 w-[7.5rem] items-center gap-2 rounded-full border bg-elev py-1 pr-3 pl-1 sm:inline-flex">
                    <span className="h-7 w-7 rounded-full bg-line/80" />
                    <span className="h-2.5 flex-1 rounded bg-line/70" />
                </span>
            </div>
        );
    }
    return (
        <span
            className="hidden h-10 w-[4.75rem] rounded-full border bg-elev sm:inline-block"
            aria-hidden
            aria-busy="true"
        />
    );
}

const LINKS = [
    { href: "/tools", label: "Tools", route: "/tools" },
    { href: "/about", label: "About", route: "/about" },
    { href: "/services", label: "Services", route: "/services" },
    { href: "/projects", label: "Projects", route: "/projects" },
    { href: "/contact", label: "Contact", route: "/contact" },
];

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

    useEffect(() => {
        document.body.style.overflow = open ? "hidden" : "";
        return () => {
            document.body.style.overflow = "";
        };
    }, [open]);

    useEffect(() => {
        const onKey = (e: KeyboardEvent) =>
            e.key === "Escape" && setOpen(false);
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, []);

    // Drawer links come in on a stagger rather than a shared CSS delay, so the
    // list reads top-to-bottom instead of arriving as one slab.
    const drawerRef = useRef<HTMLElement>(null);
    useEffect(() => {
        const el = drawerRef.current;
        if (!el || !open) return;
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches)
            return;

        const ctx = gsap.context(() => {
            gsap.fromTo(
                "[data-drawer-item]",
                { autoAlpha: 0, x: -14 },
                {
                    autoAlpha: 1,
                    x: 0,
                    duration: 0.5,
                    ease: "expo.out",
                    stagger: 0.05,
                    delay: 0.06,
                },
            );
        }, el);

        return () => ctx.revert();
    }, [open]);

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
                            onClick={() => setOpen((v) => !v)}
                            aria-expanded={open}
                            aria-controls="mobile-menu"
                            aria-label={open ? "Close menu" : "Open menu"}
                            className="grid h-10 w-10 place-items-center rounded-full border bg-elev md:hidden"
                        >
                            {open ? <CloseIcon /> : <MenuIcon />}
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

            {/* Mobile drawer */}
            <div
                id="mobile-menu"
                className={`fixed inset-0 z-40 md:hidden ${open ? "" : "pointer-events-none"}`}
                aria-hidden={!open}
            >
                <div
                    onClick={() => setOpen(false)}
                    className={`absolute inset-0 bg-ink/80 transition-opacity duration-300 ${
                        open ? "opacity-100" : "opacity-0"
                    }`}
                />
                <nav
                    ref={drawerRef}
                    className={`absolute inset-x-0 top-17 border-b bg-elev px-5 pt-4 pb-7 shadow-lg transition-all duration-500 ${
                        open
                            ? "translate-y-0 opacity-100"
                            : "-translate-y-4 opacity-0"
                    }`}
                    style={{ transitionTimingFunction: "var(--ease-fluid)" }}
                    aria-label="Mobile"
                >
                    <ul className="flex flex-col">
                        {LINKS.map((l) => (
                            <li key={l.href} data-drawer-item>
                                <Link
                                    href={l.href}
                                    className="flex items-center justify-between border-b py-3.5 text-lg font-semibold last:border-0"
                                >
                                    {l.label}
                                    <span className="font-mono text-2xs text-muted">
                                        {l.route}
                                    </span>
                                </Link>
                            </li>
                        ))}
                    </ul>
                    <div className="mt-4" data-drawer-item>
                        {authLoading ? (
                            <p className="border-b py-3.5 text-sm text-muted">
                                Checking session…
                            </p>
                        ) : user ? (
                            <div className="auth-slot-enter flex flex-col gap-2.5">
                                <Link
                                    href="/account"
                                    className="flex items-center gap-3.5 rounded-2xl border bg-bg p-3.5 active:scale-[0.99]"
                                >
                                    <UserAvatar
                                        src={user.image}
                                        name={headerFirstName(user)}
                                        size={52}
                                    />
                                    <span className="min-w-0 flex-1">
                                        <span className="block truncate text-base font-semibold">
                                            {headerFirstName(user)}
                                        </span>
                                        <span className="block truncate text-xs text-muted">
                                            {user.email}
                                        </span>
                                    </span>
                                    <span
                                        aria-hidden
                                        className="text-lg text-muted"
                                    >
                                        ›
                                    </span>
                                </Link>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setOpen(false);
                                        void logout();
                                    }}
                                    className="rounded-2xl border py-3 text-sm font-semibold text-muted active:scale-[0.99]"
                                >
                                    Log out
                                </button>
                            </div>
                        ) : (
                            <Link
                                href="/login"
                                className="auth-slot-enter flex items-center justify-between border-b py-3.5 text-lg font-semibold"
                            >
                                Login
                                <span className="font-mono text-2xs text-muted">
                                    /login
                                </span>
                            </Link>
                        )}
                    </div>
                    <FlairButton
                        href="/contact"
                        variant="primary"
                        className="mt-6 w-full"
                        data-drawer-item
                    >
                        Hire me
                    </FlairButton>
                </nav>
            </div>
        </>
    );
}
