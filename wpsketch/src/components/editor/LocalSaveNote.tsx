"use client";

import { useSyncExternalStore } from "react";
import { localSessionSavedAt, subscribeLocalSession } from "@/lib/local-session";

function subscribe(onStoreChange: () => void) {
  return subscribeLocalSession(onStoreChange);
}

function getSnapshot() {
  return localSessionSavedAt() > 0;
}

function getServerSnapshot() {
  return false;
}

/** Quiet status: the open canvas is kept in this browser if the page reloads. */
export function LocalSaveNote() {
  const saved = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  if (!saved) return null;
  return <span className="text-pp-dim"> · Saved on this device</span>;
}
