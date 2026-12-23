"use client";

import { useState } from "react";

/**
 * Shared page-enter animation (identical in every app — tic-tac-toe is the
 * source). A full-width panel closes in from the left and right to the page
 * container, then fades away. Runs on first load and whenever `routeKey`
 * changes. Styles: page-transition.css.
 */
export function PageTransition({ routeKey }: { routeKey: string }) {
    const [doneKey, setDoneKey] = useState<string | null>(null);
    if (doneKey === routeKey) return null;

    return (
        <div
            key={routeKey}
            className="pt-overlay"
            aria-hidden
            onAnimationEnd={(e) => {
                if (e.target === e.currentTarget) setDoneKey(routeKey);
            }}
        >
            <span className="pt-overlay__mark">&gt;_</span>
        </div>
    );
}
