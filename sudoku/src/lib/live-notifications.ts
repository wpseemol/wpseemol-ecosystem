"use client";

import { useEffect, useRef } from "react";

export type LiveWaitResult = { live: boolean; cursor: string | null; changed: boolean };

/** Calls `GET /v1/notifications/wait` with the app's own API helper (headers + token). */
export type LiveWaitFn = (since: string | null, signal: AbortSignal) => Promise<LiveWaitResult>;

export function liveWaitPath(since: string | null): string {
  const qs = new URLSearchParams();
  if (since) qs.set("since", since);
  const s = qs.toString();
  return `/v1/notifications/wait${s ? `?${s}` : ""}`;
}

const RETRY_MIN_MS = 2_000;
const RETRY_MAX_MS = 30_000;

/**
 * Real-time notifications without a reload: long-polls backend-api while the tab is
 * visible and calls `onChange` a few seconds after something new arrives.
 * Paused in hidden tabs; catches up as soon as the tab is visible again.
 */
export function useLiveNotifications(enabled: boolean, wait: LiveWaitFn, onChange: () => void) {
  const waitRef = useRef(wait);
  const changeRef = useRef(onChange);
  useEffect(() => {
    waitRef.current = wait;
    changeRef.current = onChange;
  });

  useEffect(() => {
    if (!enabled) return;
    let stopped = false;
    let running = false;
    let cursor: string | null = null;
    let ctrl: AbortController | null = null;
    let retryTimer: number | undefined;
    let wakeRetry: (() => void) | null = null;

    const pause = (ms: number) =>
      new Promise<void>((resolve) => {
        wakeRetry = resolve;
        retryTimer = window.setTimeout(resolve, ms);
      });

    const run = async () => {
      if (running || stopped) return;
      running = true;
      let failures = 0;
      while (!stopped && document.visibilityState === "visible") {
        ctrl = new AbortController();
        try {
          const r = await waitRef.current(cursor, ctrl.signal);
          if (!r.live) {
            stopped = true;
            break;
          }
          const baseline = cursor === null;
          cursor = r.cursor;
          failures = 0;
          if (r.changed && !baseline) changeRef.current();
        } catch {
          if (stopped || ctrl.signal.aborted) break;
          failures += 1;
          await pause(Math.min(RETRY_MAX_MS, RETRY_MIN_MS * 2 ** (failures - 1)));
        }
      }
      running = false;
      if (!stopped && document.visibilityState === "visible") void run();
    };

    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        void run();
      } else {
        ctrl?.abort();
      }
    };
    const onOnline = () => {
      window.clearTimeout(retryTimer);
      wakeRetry?.();
    };

    void run();
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("online", onOnline);
    return () => {
      stopped = true;
      ctrl?.abort();
      window.clearTimeout(retryTimer);
      wakeRetry?.();
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("online", onOnline);
    };
  }, [enabled]);
}
