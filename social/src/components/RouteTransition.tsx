"use client";

import { usePathname } from "next/navigation";
import { PageTransition } from "./PageTransition";

/** Next.js wrapper: replays the page transition on every route change. */
export function RouteTransition() {
    return <PageTransition routeKey={usePathname() ?? "/"} />;
}
