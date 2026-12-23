"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * Shared page-enter animation (identical in every app — tic-tac-toe is the
 * source). A full-viewport surface squeezes its width to the content
 * container while the page fades up. Plays on first load from the
 * server-rendered HTML (pure CSS) and replays whenever `routeKey` changes.
 * Styles: page-transition.css.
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
    const stageRef = useRef<HTMLDivElement>(null);
    const lastKey = useRef(routeKey);

    useEffect(() => {
        const el = stageRef.current;
        if (!el || lastKey.current === routeKey) return;
        lastKey.current = routeKey;
        el.classList.remove("pt-run");
        void el.offsetWidth;
        el.classList.add("pt-run");
    }, [routeKey]);

    return (
        <div
            ref={stageRef}
            className={className ? `pt-stage pt-run ${className}` : "pt-stage pt-run"}
        >
            <div className="pt-page">{children}</div>
        </div>
    );
}
