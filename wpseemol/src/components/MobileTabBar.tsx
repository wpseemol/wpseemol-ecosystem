"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import UserAvatar from "./UserAvatar";
import { useAuth } from "./AuthProvider";
import { headerFirstName } from "@/lib/auth";

const stroke = {
    viewBox: "0 0 24 24",
    width: 23,
    height: 23,
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
};

function HomeIcon() {
    return (
        <svg {...stroke}>
            <path d="M3.5 10.5 12 3.5l8.5 7" />
            <path d="M5.5 9v10a1.5 1.5 0 0 0 1.5 1.5h3.5V15h3v5.5H17a1.5 1.5 0 0 0 1.5-1.5V9" />
        </svg>
    );
}

function ToolsIcon() {
    return (
        <svg {...stroke}>
            <rect x="3.5" y="3.5" width="7" height="7" rx="2" />
            <rect x="13.5" y="3.5" width="7" height="7" rx="2" />
            <rect x="3.5" y="13.5" width="7" height="7" rx="2" />
            <path d="M17 13.5v7M13.5 17h7" />
        </svg>
    );
}

function ProjectsIcon() {
    return (
        <svg {...stroke}>
            <path d="M3.5 7.5A1.5 1.5 0 0 1 5 6h4l2 2h8a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 19 20H5a1.5 1.5 0 0 1-1.5-1.5Z" />
            <path d="m10 12-2 2 2 2M14 12l2 2-2 2" />
        </svg>
    );
}

function UserIcon() {
    return (
        <svg {...stroke}>
            <circle cx="12" cy="8" r="4" />
            <path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" />
        </svg>
    );
}

function ChatIcon() {
    return (
        <svg {...stroke} width={25} height={25}>
            <path d="M4.5 18.5 6 14a7.5 7.5 0 1 1 2.6 3.4l-4.1 1.1Z" />
            <circle cx="9.2" cy="12" r="0.9" fill="currentColor" stroke="none" />
            <circle cx="12" cy="12" r="0.9" fill="currentColor" stroke="none" />
            <circle cx="14.8" cy="12" r="0.9" fill="currentColor" stroke="none" />
        </svg>
    );
}

function Tab({
    href,
    label,
    active,
    children,
}: {
    href: string;
    label: string;
    active: boolean;
    children: ReactNode;
}) {
    return (
        <Link
            href={href}
            aria-current={active ? "page" : undefined}
            className={`relative flex flex-col items-center justify-center gap-1 pt-2.5 pb-2 text-[11px] font-medium transition-colors active:scale-95 ${
                active ? "text-body" : "text-muted"
            }`}
        >
            {active ? (
                <span
                    aria-hidden
                    className="absolute top-0 h-0.5 w-8 rounded-b-full"
                    style={{ background: "var(--grad)" }}
                />
            ) : null}
            {children}
            {label}
        </Link>
    );
}

/** Phone-only app-style bottom navigation for the whole site. */
export default function MobileTabBar() {
    const pathname = usePathname();
    const { user, loading } = useAuth();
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
    // The account dashboard has its own section tab bar.
    if (pathname.startsWith("/account")) return null;

    const is = (href: string) =>
        href === "/"
            ? pathname === "/"
            : pathname === href || pathname.startsWith(`${href}/`);

    return (
        <>
            <div
                aria-hidden
                className="h-[calc(4.25rem+env(safe-area-inset-bottom))] bg-black md:hidden"
            />
            <nav
                aria-label="App"
                className={`fixed inset-x-0 bottom-0 z-60 border-t bg-ink/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md transition-transform duration-300 motion-reduce:transition-none md:hidden ${
                    hidden
                        ? "pointer-events-none translate-y-[calc(100%+1.75rem)]"
                        : "translate-y-0"
                }`}
                style={{ transitionTimingFunction: "var(--ease-fluid)" }}
            >
                <div className="mx-auto grid h-17 max-w-lg grid-cols-5 items-stretch">
                    <Tab href="/" label="Home" active={is("/")}>
                        <HomeIcon />
                    </Tab>
                    <Tab href="/tools" label="Tools" active={is("/tools")}>
                        <ToolsIcon />
                    </Tab>

                    <Link
                        href="/contact"
                        aria-current={is("/contact") ? "page" : undefined}
                        className="flex flex-col items-center justify-end gap-1 pb-2 text-[11px] font-medium text-body"
                    >
                        <span
                            className="-mt-6 grid h-14 w-14 place-items-center rounded-full text-white shadow-[0_10px_28px_-10px_var(--brand)] ring-4 ring-ink transition-transform active:scale-95"
                            style={{ background: "var(--grad)" }}
                        >
                            <ChatIcon />
                        </span>
                        Hire me
                    </Link>

                    <Tab
                        href="/projects"
                        label="Projects"
                        active={is("/projects")}
                    >
                        <ProjectsIcon />
                    </Tab>

                    {user ? (
                        <Tab href="/account" label="Account" active={false}>
                            <UserAvatar
                                src={user.image}
                                name={headerFirstName(user)}
                                size={24}
                                className="ring-1 ring-line"
                            />
                        </Tab>
                    ) : (
                        <Tab
                            href={loading ? "/account" : "/login"}
                            label={loading ? "Account" : "Login"}
                            active={is("/login")}
                        >
                            <UserIcon />
                        </Tab>
                    )}
                </div>
            </nav>
        </>
    );
}
