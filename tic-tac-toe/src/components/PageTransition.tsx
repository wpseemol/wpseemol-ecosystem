"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * Shared page-enter animation (identical in every app — tic-tac-toe is the
 * source). The page content starts zoomed to fill the viewport, then squeezes
 * into its container. Runs on first load (pure CSS, before hydration) and
 * replays whenever `routeKey` changes. Styles: page-transition.css.
 */
export function PageTransition({
    routeKey,
    className,
    children,
}: {
    routeKey: string;
    className?: string;
    children: ReactNode;
}) {
    const pageRef = useRef<HTMLDivElement>(null);
    const lastKey = useRef(routeKey);

    useEffect(() => {
        const el = pageRef.current;
        if (!el || lastKey.current === routeKey) return;
        lastKey.current = routeKey;
        el.style.animation = "none";
        void el.offsetWidth;
        el.style.animation = "";
    }, [routeKey]);

    return (
        <div className={className ? `pt-stage ${className}` : "pt-stage"}>
            <div ref={pageRef} className="pt-page">
                {children}
            </div>
        </div>
    );
}
