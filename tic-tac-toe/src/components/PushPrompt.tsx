"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { NOTIFICATIONS_EVENT } from "@/components/NotificationBell";
import {
  dismissPrompt,
  enablePush,
  promptDismissedRecently,
  pushState,
  subscribePush,
} from "@/lib/push";

const HIDDEN_ON = ["/login"];

/**
 * Signed-in players: asks once (first visit / right after login) to turn on
 * browser notifications. The browser permission popup only opens on "Allow".
 */
export function PushPrompt() {
  const { user } = useAuth();
  const pathname = usePathname() || "/";
  const [promptForUser, setPromptForUser] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const show = Boolean(user && promptForUser === user.id);

  useEffect(() => {
    if (!user) return;
    const state = pushState();
    if (state === "granted") {
      void subscribePush().catch(() => {});
      return;
    }
    if (state !== "default" || promptDismissedRecently()) return;
    const id = window.setTimeout(() => setPromptForUser(user.id), 1500);
    return () => window.clearTimeout(id);
  }, [user]);

  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    const onMessage = (e: MessageEvent) => {
      if ((e.data as { type?: string } | null)?.type === "ttt:push") {
        window.dispatchEvent(new Event(NOTIFICATIONS_EVENT));
      }
    };
    navigator.serviceWorker.addEventListener("message", onMessage);
    return () => navigator.serviceWorker.removeEventListener("message", onMessage);
  }, []);

  if (!show || !user || HIDDEN_ON.some((p) => pathname.startsWith(p))) return null;

  async function allow() {
    setBusy(true);
    setNote(null);
    try {
      const result = await enablePush();
      if (result === "granted") {
        setPromptForUser(null);
      } else {
        dismissPrompt();
        setNote(
          result === "denied"
            ? "Blocked in your browser. Allow notifications from the lock icon in the address bar."
            : "Not turned on. You can enable it later in Account → Privacy.",
        );
        window.setTimeout(() => setPromptForUser(null), 4000);
      }
    } catch {
      setNote("Couldn't turn on notifications. Try again from Account → Privacy.");
    } finally {
      setBusy(false);
    }
  }

  function later() {
    dismissPrompt();
    setPromptForUser(null);
  }

  return (
    <div
      role="dialog"
      aria-labelledby="push-prompt-title"
      aria-describedby="push-prompt-text"
      className="fixed inset-x-3 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-1100 mx-auto max-w-sm rounded-2xl border border-line bg-elev p-4 shadow-2xl sm:right-5 sm:bottom-5 sm:left-auto sm:mx-0"
    >
      <div className="flex gap-3">
        <span
          className="bell-ring grid size-11 shrink-0 place-items-center rounded-xl bg-brand-500/15 text-brand-500"
          aria-hidden
        >
          <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" strokeLinecap="round" />
          </svg>
        </span>
        <div className="min-w-0">
          <p id="push-prompt-title" className="font-display text-base font-bold">
            Turn on notifications?
          </p>
          <p id="push-prompt-text" className="mt-1 text-sm text-body">
            {note ?? "Know right away when a friend sends a request or accepts yours — even when this tab is closed."}
          </p>
        </div>
      </div>
      {note ? null : (
        <div className="mt-4 flex justify-end gap-2">
          <button
            type="button"
            onClick={later}
            disabled={busy}
            className="h-10 rounded-xl border border-line bg-surface px-4 text-sm font-semibold text-body transition-colors hover:border-brand-500/50"
          >
            Not now
          </button>
          <button
            type="button"
            onClick={() => void allow()}
            disabled={busy}
            className="h-10 rounded-xl bg-brand-500 px-4 text-sm font-semibold text-white transition-colors hover:bg-brand-600 disabled:opacity-60"
          >
            {busy ? "Turning on…" : "Allow"}
          </button>
        </div>
      )}
    </div>
  );
}
