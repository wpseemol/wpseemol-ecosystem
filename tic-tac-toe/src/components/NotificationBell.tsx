"use client";

import Link from "next/link";
import { Popover } from "radix-ui";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import {
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { UserAvatar } from "@/components/UserAvatar";
import { apiFetch, avatarSrc, displayName } from "@/lib/auth";
import type { AppNotification } from "@/lib/friends";
import { liveWaitPath, useLiveNotifications, type LiveWaitResult } from "@/lib/live-notifications";
import { cn } from "@/lib/utils";

const POLL_MS = 30_000;
/** Fired after friend actions elsewhere so the bell refreshes right away. */
export const NOTIFICATIONS_EVENT = "ttt:notifications";
const PHONE_QUERY = "(max-width: 639px)";

function subscribePhone(cb: () => void) {
  const mq = window.matchMedia(PHONE_QUERY);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}

function usePhone() {
  return useSyncExternalStore(
    subscribePhone,
    () => window.matchMedia(PHONE_QUERY).matches,
    () => false,
  );
}

function timeAgo(iso: string): string {
  const s = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return "just now";
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h`;
  const d = Math.round(h / 24);
  return d < 7 ? `${d}d` : new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const phone = usePhone();
  const [items, setItems] = useState<AppNotification[]>([]);
  const [unread, setUnread] = useState(0);
  const [busy, setBusy] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await apiFetch<{ notifications: AppNotification[]; unread: number }>(
        "/v1/tictactoe/notifications?limit=20",
      );
      setItems(data.notifications);
      setUnread(data.unread);
      setLoaded(true);
    } catch {
      /* offline / signed out — keep the last state */
    }
  }, []);

  useEffect(() => {
    const initial = window.setTimeout(() => void load(), 0);
    const tick = () => {
      if (document.visibilityState === "visible") void load();
    };
    const onSwMessage = (e: MessageEvent) => {
      if (e.data && typeof e.data === "object" && (e.data as { type?: string }).type === "ttt:push") {
        void load();
      }
    };
    const id = window.setInterval(tick, POLL_MS);
    window.addEventListener("focus", tick);
    window.addEventListener(NOTIFICATIONS_EVENT, tick);
    navigator.serviceWorker?.addEventListener("message", onSwMessage);
    return () => {
      window.clearTimeout(initial);
      window.clearInterval(id);
      window.removeEventListener("focus", tick);
      window.removeEventListener(NOTIFICATIONS_EVENT, tick);
      navigator.serviceWorker?.removeEventListener("message", onSwMessage);
    };
  }, [load]);

  useLiveNotifications(
    true,
    (since, signal) => apiFetch<LiveWaitResult>(liveWaitPath(since), { signal }),
    () => window.dispatchEvent(new Event(NOTIFICATIONS_EVENT)),
  );

  async function markAllRead() {
    if (unread === 0) return;
    setUnread(0);
    setItems((prev) => prev.map((n) => (n.readAt ? n : { ...n, readAt: new Date().toISOString() })));
    try {
      await apiFetch("/v1/tictactoe/notifications/read", { method: "POST", body: "{}" });
    } catch {
      void load();
    }
  }

  async function respond(n: AppNotification, verb: "accept" | "decline") {
    if (!n.friendship) return;
    setBusy(n.id);
    try {
      await apiFetch(`/v1/tictactoe/friends/${encodeURIComponent(n.friendship.id)}/${verb}`, { method: "POST" });
      window.dispatchEvent(new Event("ttt:friends"));
      await load();
    } catch {
      await load();
    } finally {
      setBusy(null);
    }
  }

  const friendsLink = (
    <Link
      href="/friends"
      onClick={() => setOpen(false)}
      className="rounded-lg border border-line px-2.5 py-1 font-mono text-2xs uppercase tracking-widest text-body transition-colors hover:text-brand-ink"
    >
      Friends
    </Link>
  );

  const list = (
    <>
      {loaded && items.length === 0 ? (
        <li className="px-4 py-10 text-center text-sm text-body/70">
          No notifications yet. Friend requests and challenges show up here.
        </li>
      ) : null}
      {items.map((n) => {
        const who = n.actor ? displayName(n.actor) : "Someone";
        const pendingIncoming = n.type === "friend_request" && n.friendship?.status === "pending" && n.friendship.direction === "incoming";
        const isChallenge = n.type === "play_request" || n.type === "play_accepted";
        return (
          <li
            key={n.id}
            className={cn("flex gap-3 border-b border-line px-4 py-3 last:border-0", !n.readAt && "bg-brand-500/8")}
          >
            <UserAvatar src={n.actor ? avatarSrc(n.actor) : null} name={who} size={40} className="border border-line" />
            <div className="min-w-0 flex-1">
              <p className="text-sm leading-snug text-body">
                <strong className="font-semibold">{who}</strong>{" "}
                {n.type === "friend_request"
                  ? n.friendship?.status === "accepted"
                    ? "is now your friend."
                    : "sent you a friend request."
                  : n.type === "friend_accepted"
                    ? "accepted your friend request."
                    : n.type === "play_request"
                      ? "challenged you to a game."
                      : n.type === "play_accepted"
                        ? "accepted your challenge — your game is live."
                        : "sent you a notification."}
              </p>
              <p className="mt-0.5 font-mono text-2xs text-body/60">{timeAgo(n.createdAt)}</p>
              {pendingIncoming ? (
                <div className="mt-2 flex gap-2">
                  <button
                    type="button"
                    disabled={busy === n.id}
                    onClick={() => void respond(n, "accept")}
                    className="h-8 rounded-lg bg-brand-500 px-3 text-xs font-semibold text-white transition-colors hover:bg-brand-600 disabled:opacity-60"
                  >
                    Accept
                  </button>
                  <button
                    type="button"
                    disabled={busy === n.id}
                    onClick={() => void respond(n, "decline")}
                    className="h-8 rounded-lg border border-line px-3 text-xs font-semibold text-body transition-colors hover:bg-surface disabled:opacity-60"
                  >
                    Decline
                  </button>
                </div>
              ) : isChallenge ? (
                <div className="mt-2">
                  <Link
                    href="/play/online"
                    onClick={() => setOpen(false)}
                    className="inline-flex h-8 items-center rounded-lg bg-brand-500 px-3 text-xs font-semibold text-white transition-colors hover:bg-brand-600"
                  >
                    {n.type === "play_accepted" ? "Open match" : "View challenge"}
                  </Link>
                </div>
              ) : null}
            </div>
            {!n.readAt ? <span className="mt-1.5 size-2 shrink-0 rounded-full bg-brand-400" aria-label="Unread" /> : null}
          </li>
        );
      })}
    </>
  );

  return (
    <>
      <Popover.Root
        open={open}
        onOpenChange={(v) => {
          setOpen(v);
          if (v) {
            void load();
            window.setTimeout(() => void markAllRead(), 1200);
          }
        }}
      >
        <Popover.Trigger asChild>
          <button
            type="button"
            className="relative inline-flex h-10 w-10 items-center justify-center rounded-xl border border-line bg-elev text-body transition-colors hover:bg-surface"
            aria-label={unread ? `Notifications — ${unread} unread` : "Notifications"}
          >
            <svg viewBox="0 0 24 24" className={cn("h-4.5 w-4.5", unread > 0 && "bell-ring")} fill="none" aria-hidden>
              <path
                d="M6 9.5a6 6 0 1 1 12 0c0 4.5 1.8 6 1.8 6H4.2S6 14 6 9.5Z"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinejoin="round"
              />
              <path d="M10 19a2.2 2.2 0 0 0 4 0" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
            </svg>
            {unread > 0 ? (
              <span className="absolute -top-1.5 -right-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-danger px-1 font-mono text-[10px] font-bold text-white ring-2 ring-ink">
                {unread > 9 ? "9+" : unread}
              </span>
            ) : null}
          </button>
        </Popover.Trigger>
        {phone ? null : (
          <Popover.Portal>
            <Popover.Content
              align="end"
              sideOffset={8}
              collisionPadding={12}
              className="z-1100 w-[min(24rem,calc(100vw-1.5rem))] overflow-hidden rounded-card border border-line bg-elev shadow-[0_24px_60px_-24px_rgb(0_0_0/0.6)] data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95"
            >
              <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
                <p className="font-display text-base font-bold text-body">Notifications</p>
                {friendsLink}
              </div>
              <ul className="max-h-[min(28rem,70vh)] overflow-y-auto scrollbar-none">{list}</ul>
            </Popover.Content>
          </Popover.Portal>
        )}
      </Popover.Root>

      <Dialog open={open && phone} onOpenChange={setOpen}>
        <DialogContent aria-describedby={undefined}>
          <DialogHeader className="flex-row items-center justify-between gap-3">
            <DialogTitle>Notifications</DialogTitle>
            {friendsLink}
          </DialogHeader>
          <DialogBody className="px-0 pb-0 sm:px-0">
            <ul className="border-t border-line">{list}</ul>
          </DialogBody>
          <DialogFooter>
            <DialogClose asChild>
              <button
                type="button"
                className="h-12 w-full rounded-2xl border border-line bg-surface text-[15px] font-medium text-body"
              >
                Close
              </button>
            </DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
