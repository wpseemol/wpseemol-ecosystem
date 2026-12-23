"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { PageTransition } from "./PageTransition";

/** Next.js wrapper: replays the page transition on every route change. */
export function RouteTransition({
    className,
    children,
}: {
    className?: string;
    children: ReactNode;
}) {
    return (
        <PageTransition routeKey={usePathname() ?? "/"} className={className}>
            {children}
        </PageTransition>
    );
}
