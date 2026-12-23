"use client";

import { useEffect, useState } from "react";
import { useAuth } from "./AuthProvider";
import { inboxUnseenCount, INBOX_CHANGED_EVENT } from "@/lib/place-friends";

const POLL_MS = 90_000;

/** Number of places friends sent me that I haven't opened yet (0 when logged out). */
export function useInboxUnseen(): number {
    const { user } = useAuth();
    const [count, setCount] = useState(0);

    useEffect(() => {
        if (!user) return;
        let alive = true;
        const refresh = () => {
            if (document.visibilityState === "hidden") return;
            inboxUnseenCount()
                .then((n) => alive && setCount(n))
                .catch(() => {});
        };
        const first = window.setTimeout(refresh, 0);
        const timer = window.setInterval(refresh, POLL_MS);
        window.addEventListener(INBOX_CHANGED_EVENT, refresh);
        document.addEventListener("visibilitychange", refresh);
        return () => {
            alive = false;
            window.clearTimeout(first);
            window.clearInterval(timer);
            window.removeEventListener(INBOX_CHANGED_EVENT, refresh);
            document.removeEventListener("visibilitychange", refresh);
        };
    }, [user]);

    return user ? count : 0;
}
