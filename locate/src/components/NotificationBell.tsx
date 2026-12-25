"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import {
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { authFetch, type AuthUser } from "@/lib/auth";
import { liveWaitPath, useLiveNotifications, type LiveWaitResult } from "@/lib/live-notifications";
import {
  INBOX_CHANGED_EVENT,
  listInbox,
  markInboxSeen,
  type InboxShare,
} from "@/lib/place-friends";

type Notice = {
  id: string;
  title: string;
  body: string;
  /** Deep link, e.g. /account?tab=profile or /places?tab=shared */
  href?: string;
  /** Read state lives on the server (shared places), not in localStorage. */
  unread?: boolean;
};

/** Fired with the target href when a notice is opened — pages already on that route switch tabs in place. */
export const NOTICE_NAVIGATE_EVENT = "locate:notice-navigate";

const READ_KEY = "locate_account_notices_read";
const PHONE_QUERY = "(max-width: 639px)";
const INBOX_POLL_MS = 90_000;
const MAX_SHARES = 8;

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

function loadReadIds(): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = localStorage.getItem(READ_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed)
      ? new Set(parsed.filter((x) => typeof x === "string"))
      : new Set();
  } catch {
    return new Set();
  }
}

function saveReadIds(ids: Set<string>) {
  localStorage.setItem(READ_KEY, JSON.stringify([...ids]));
}

export function buildAccountNotices(user: AuthUser): Notice[] {
  const list: Notice[] = [];
  if (!user.username) {
    list.push({
      id: "set-username",
      title: "Choose a username",
      body: "Add a public username so your profile feels complete.",
      href: "/account?tab=profile",
    });
  }
  if (!user.imageUrl) {
    list.push({
      id: "upload-photo",
      title: "Upload a profile photo",
      body: "Replace the Gmail image with your own (crop + compress first).",
      href: "/account?tab=photo",
    });
  }
  list.push({
    id: "welcome",
    title: "Welcome to your dashboard",
    body: "Manage profile, photo, and session from this page.",
    href: "/account",
  });
  return list;
}

function shareNotice(s: InboxShare): Notice {
  const who = s.from.name || s.from.username || "A friend";
  return {
    id: `share:${s.shareId}`,
    title: `${who} shared a location with you`,
    body: s.note ? `${s.place.name} · “${s.note}”` : s.place.name,
    href: "/places?tab=shared",
    unread: !s.seenAt,
  };
}

/** Places friends sent me — refreshed like the Saved tab badge. */
function useInboxShares(userId: string): InboxShare[] {
  const [state, setState] = useState<{ userId: string; shares: InboxShare[] }>({
    userId,
    shares: [],
  });

  useEffect(() => {
    let alive = true;
    const refresh = () => {
      if (document.visibilityState === "hidden") return;
      listInbox()
        .then((data) => alive && setState({ userId, shares: data.shares }))
        .catch(() => {});
    };
    const first = window.setTimeout(refresh, 0);
    const timer = window.setInterval(refresh, INBOX_POLL_MS);
    window.addEventListener(INBOX_CHANGED_EVENT, refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      alive = false;
      window.clearTimeout(first);
      window.clearInterval(timer);
      window.removeEventListener(INBOX_CHANGED_EVENT, refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [userId]);

  return state.userId === userId ? state.shares : [];
}

function BellIcon({ width = 18, height = 18 }: { width?: number; height?: number }) {
  return (
    <svg
      width={width}
      height={height}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M6.2 9.2a5.8 5.8 0 0 1 11.6 0c0 3.4 1.2 4.6 1.2 4.6H5s1.2-1.2 1.2-4.6Z" />
      <path d="M10 18.2a2 2 0 0 0 4 0" />
    </svg>
  );
}

type Props = {
  user: AuthUser;
  className?: string;
};

export default function NotificationBell({ user, className = "" }: Props) {
  const router = useRouter();
  const panelId = useId();
  const btnRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const phone = usePhone();
  const [readIds, setReadIds] = useState<Set<string>>(loadReadIds);
  const [readFor, setReadFor] = useState(user.id);
  if (readFor !== user.id) {
    setReadFor(user.id);
    setReadIds(loadReadIds());
  }

  const shares = useInboxShares(user.id);
  useLiveNotifications(
    true,
    (since, signal) => authFetch<LiveWaitResult>(liveWaitPath(since), { signal }),
    () => window.dispatchEvent(new Event(INBOX_CHANGED_EVENT)),
  );
  const accountNotices = buildAccountNotices(user);
  const notices = [
    ...shares.slice(0, MAX_SHARES).map(shareNotice),
    ...accountNotices,
  ];
  const isUnread = (n: Notice) => n.unread ?? !readIds.has(n.id);
  const unreadCount = notices.filter(isUnread).length;

  useEffect(() => {
    if (!open || phone) return;
    const onDoc = (e: MouseEvent) => {
      const t = e.target as Node;
      if (panelRef.current?.contains(t)) return;
      if (btnRef.current?.contains(t)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      window.removeEventListener("keydown", onKey);
    };
  }, [open, phone]);

  const markAllRead = () => {
    const next = new Set(readIds);
    for (const n of accountNotices) next.add(n.id);
    setReadIds(next);
    saveReadIds(next);
    if (shares.some((s) => !s.seenAt)) void markInboxSeen().catch(() => {});
  };

  const markRead = (id: string) => {
    const next = new Set(readIds);
    next.add(id);
    setReadIds(next);
    saveReadIds(next);
  };

  const handleNotice = (n: Notice) => {
    if (n.unread === undefined) markRead(n.id);
    setOpen(false);
    if (!n.href) return;
    router.push(n.href);
    window.dispatchEvent(
      new CustomEvent<string>(NOTICE_NAVIGATE_EVENT, { detail: n.href }),
    );
  };

  const markAllButton =
    unreadCount > 0 ? (
      <button
        type="button"
        className="rounded-lg border border-line px-2.5 py-1 font-mono text-2xs text-brand-ink transition-colors hover:bg-surface"
        onClick={markAllRead}
      >
        Mark all read
      </button>
    ) : null;

  const items = notices.map((n) => {
    const unreadItem = isUnread(n);
    return (
      <li key={n.id} className="border-b border-line last:border-b-0">
        <button
          type="button"
          className={`block w-full px-4 py-3 text-left transition-colors hover:bg-surface max-sm:px-5 max-sm:py-4 ${
            unreadItem ? "bg-brand-500/5" : ""
          }`}
          onClick={() => handleNotice(n)}
        >
          <span className="flex items-start gap-2.5">
            {unreadItem ? (
              <span
                className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brand-500"
                aria-hidden
              />
            ) : (
              <span className="mt-1.5 h-2 w-2 shrink-0" />
            )}
            <span className="min-w-0">
              <span className="block text-sm font-medium max-sm:text-[15px]">
                {n.title}
              </span>
              <span className="mt-0.5 block text-xs text-body/75 max-sm:text-[13px]">
                {n.body}
              </span>
            </span>
          </span>
        </button>
      </li>
    );
  });

  return (
    <div className={`relative ${className}`}>
      <button
        ref={btnRef}
        type="button"
        className="relative grid h-10 w-10 place-items-center rounded-xl border border-line bg-elev text-body transition-colors hover:border-brand-500/50"
        aria-label={
          unreadCount
            ? `${unreadCount} unread notifications`
            : "Notifications"
        }
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((v) => !v)}
      >
        <BellIcon width={18} height={18} />
        {unreadCount > 0 ? (
          <span className="absolute top-1 right-1 grid h-4 min-w-4 place-items-center rounded-full bg-brand-500 px-1 font-mono text-[10px] leading-none text-white">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        ) : null}
      </button>

      {open && !phone ? (
        <div
          ref={panelRef}
          id={panelId}
          role="region"
          aria-label="Notifications"
          className="absolute top-[calc(100%+0.5rem)] right-0 z-50 w-88 overflow-hidden rounded-2xl border border-line bg-elev shadow-xl"
        >
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <p className="text-sm font-semibold">Notifications</p>
            {markAllButton}
          </div>
          <ul className="max-h-80 overflow-y-auto">{items}</ul>
        </div>
      ) : null}

      <Dialog open={open && phone} onOpenChange={setOpen}>
        <DialogContent aria-describedby={undefined}>
          <DialogHeader className="flex-row items-center justify-between gap-3">
            <DialogTitle>Notifications</DialogTitle>
            {markAllButton}
          </DialogHeader>
          <DialogBody className="px-0 pb-0 sm:px-0">
            <ul className="border-t border-line">{items}</ul>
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
    </div>
  );
}
