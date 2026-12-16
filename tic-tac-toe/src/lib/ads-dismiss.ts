"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";

export const ADS_DISMISS_KEY = "ttt-ads-dismissed-until";
const DISMISS_MS = 15 * 60 * 1000;

type Listener = () => void;

let dismissedUntil = 0;
let hydrated = false;
const listeners = new Set<Listener>();

function emit() {
  for (const l of listeners) l();
}

function readStorage(): number {
  try {
    return Number(sessionStorage.getItem(ADS_DISMISS_KEY) || "0");
  } catch {
    return 0;
  }
}

function writeStorage(until: number) {
  try {
    sessionStorage.setItem(ADS_DISMISS_KEY, String(until));
  } catch {
    // ignore
  }
}

function getSnapshot() {
  return Date.now() < dismissedUntil;
}

function getServerSnapshot() {
  return false;
}

function subscribe(listener: Listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Hydrate dismiss state once in the browser so every ad slot stays in sync. */
export function hydrateAdsDismiss() {
  if (hydrated || typeof window === "undefined") return;
  hydrated = true;
  dismissedUntil = readStorage();
  emit();
}

export function dismissAllAds() {
  dismissedUntil = Date.now() + DISMISS_MS;
  writeStorage(dismissedUntil);
  emit();
}

export function areAdsDismissed() {
  return getSnapshot();
}

/** True when the user closed any ad — hides every BrandAdSlot / PageAds unit. */
export function useAdsDismissed() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    hydrateAdsDismiss();
    setReady(true);
  }, []);

  const dismissed = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot,
  );

  const dismiss = useCallback(() => {
    dismissAllAds();
  }, []);

  return { ready, dismissed, dismiss };
}
