"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Popover } from "radix-ui";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { useAuth } from "@/components/AuthProvider";
import {
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  fetchSudokuNotifications,
  markSudokuNotificationsRead,
  type SudokuNotification,
} from "@/lib/api-client";
import { apiFetch, type AuthUser } from "@/lib/auth";
import { liveWaitPath, useLiveNotifications, type LiveWaitResult } from "@/lib/live-notifications";
import { cn } from "@/lib/utils";

const POLL_MS = 30_000;
const LOCAL_READ_KEY = "sudoku_account_notices_read";
export const SUDOKU_NOTIFICATIONS_EVENT = "sudoku:notifications";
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

type LocalNotice = {
  id: string;
  title: string;
  body: string;
  href: string;
};

function loadLocalRead(): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = localStorage.getItem(LOCAL_READ_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed)
      ? new Set(parsed.filter((x): x is string => typeof x === "string"))
      : new Set();
  } catch {
    return new Set();
  }
}

function saveLocalRead(ids: Set<string>) {
  try {
    localStorage.setItem(LOCAL_READ_KEY, JSON.stringify([...ids]));
  } catch {
    /* ignore */
  }
}

export function buildAccountNotices(user: AuthUser): LocalNotice[] {
  const list: LocalNotice[] = [];
  if (!user.username) {
    list.push({
      id: "set-username",
      title: "Choose a public username",
      body: "Set your handle so Monthly & Yearly Championship leaderboards show @username.",
      href: "/account?tab=profile",
    });
  }
  if (!user.imageUrl) {
    list.push({
      id: "upload-photo",
      title: "Upload a custom profile photo",
      body: "Champions are featured on the Playground — crop & upload your avatar.",
      href: "/account?tab=photo",
    });
  }
  return list;
}

function serverNoticeCopy(type: string): { title: string; body: string; href: string } {
  if (type === "sudoku_month_winner") {
    return {
      title: "You won Sudoku Champion of the Month!",
      body: "Claim your 30-day Free Winner Ad to showcase your project across wpseemol sites.",
      href: "/account?tab=winner-ad",
    };
  }
  if (type === "sudoku_year_winner") {
    return {
      title: "You won Sudoku Player of the Year!",
      body: "Your annual championship crown and featured ad slot are now unlocked.",
      href: "/account?tab=winner-ad",
    };
  }
  if (type === "sudoku_first_solver") {
    return {
      title: "First-Solver Pattern Claimed!",
      body: "You were the first player to solve a verified Sudoku pattern (+50 bonus pts).",
      href: "/play",
    };
  }
  if (type === "sudoku_winner_ad_live") {
    return {
      title: "Your Winner Ad is live",
      body: "Your sponsored card is now rotating across Locate, Tic-Tac-Toe, and Social.",
      href: "/account?tab=winner-ad",
    };
  }
  return {
    title: "Welcome to Sudoku Championship",
    body: "3 mistakes disqualify a run. Solve verified puzzles to climb Monthly & Yearly standings.",
    href: "/play",
  };
}

function timeAgo(iso: string): string {
  const s = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return "just now";
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.round(h / 24);
  return d < 7 ? `${d}d ago` : new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

export function NotificationBell({ onNavigate }: { onNavigate?: (href: string) => void } = {}) {
  const { user } = useAuth();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const phone = usePhone();
  const [serverItems, setServerItems] = useState<SudokuNotification[]>([]);
  const [serverUnread, setServerUnread] = useState(0);
  const [localRead, setLocalRead] = useState<Set<string>>(() => loadLocalRead());

  const load = useCallback(async () => {
    if (!user) return;
    try {
      const data = await fetchSudokuNotifications();
      setServerItems(data.notifications);
      setServerUnread(data.unread);
    } catch {
      /* offline or signed out */
    }
  }, [user]);

  useEffect(() => {
    if (!user) return;
    const initial = window.setTimeout(() => void load(), 0);
    const tick = () => {
      if (document.visibilityState === "visible") void load();
    };
    const id = window.setInterval(tick, POLL_MS);
    window.addEventListener("focus", tick);
    window.addEventListener(SUDOKU_NOTIFICATIONS_EVENT, tick);
    return () => {
      window.clearTimeout(initial);
      window.clearInterval(id);
      window.removeEventListener("focus", tick);
      window.removeEventListener(SUDOKU_NOTIFICATIONS_EVENT, tick);
    };
  }, [user, load]);

  useLiveNotifications(
    Boolean(user),
    (since, signal) => apiFetch<LiveWaitResult>(liveWaitPath(since), { signal }),
    () => window.dispatchEvent(new Event(SUDOKU_NOTIFICATIONS_EVENT)),
  );

  if (!user) return null;

  const accountTips = buildAccountNotices(user);
  const unreadTips = accountTips.filter((t) => !localRead.has(t.id)).length;
  const totalUnread = serverUnread + unreadTips;

  const markAll = async () => {
    const nextLocal = new Set(localRead);
    for (const t of accountTips) nextLocal.add(t.id);
    setLocalRead(nextLocal);
    saveLocalRead(nextLocal);

    if (serverUnread > 0) {
      setServerUnread(0);
      setServerItems((prev) =>
        prev.map((n) => (n.readAt ? n : { ...n, readAt: new Date().toISOString() })),
      );
      try {
        await markSudokuNotificationsRead();
      } catch {
        void load();
      }
    }
  };

  const openHref = (href: string, localId?: string) => {
    if (localId) {
      const next = new Set(localRead);
      next.add(localId);
      setLocalRead(next);
      saveLocalRead(next);
    }
    setOpen(false);
    if (onNavigate) onNavigate(href);
    else router.push(href);
  };

  const headerActions = (
    <div className="flex items-center gap-2">
      {totalUnread > 0 ? (
        <button
          type="button"
          onClick={() => void markAll()}
          className="font-mono text-2xs text-brand-ink hover:underline"
        >
          Mark all read
        </button>
      ) : null}
      <Link
        href="/account"
        onClick={() => setOpen(false)}
        className="rounded-lg border border-line px-2.5 py-1 font-mono text-2xs tracking-widest text-body uppercase transition-colors hover:text-brand-ink"
      >
        Account
      </Link>
    </div>
  );

  const list = (
    <>
      {serverItems.map((n) => {
        const copy = serverNoticeCopy(n.type);
        const isUnread = !n.readAt;
        return (
          <li
            key={n.id}
            className={cn(
              "border-b border-line last:border-0",
              isUnread && "bg-brand-500/8",
            )}
          >
            <button
              type="button"
              onClick={() => openHref(copy.href)}
              className="flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-surface"
            >
              <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-xl bg-brand/15 font-mono text-xs font-bold text-brand-ink">
                9×9
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-body">{copy.title}</span>
                <span className="mt-0.5 block text-xs text-muted">{copy.body}</span>
                <span className="mt-1 block font-mono text-2xs text-muted">
                  {timeAgo(n.createdAt)}
                </span>
              </span>
              {isUnread ? (
                <span className="mt-1.5 size-2 shrink-0 rounded-full bg-brand-400" />
              ) : null}
            </button>
          </li>
        );
      })}

      {accountTips.map((tip) => {
        const isUnread = !localRead.has(tip.id);
        return (
          <li
            key={tip.id}
            className={cn(
              "border-b border-line last:border-0",
              isUnread && "bg-brand-500/5",
            )}
          >
            <button
              type="button"
              onClick={() => openHref(tip.href, tip.id)}
              className="flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-surface"
            >
              <span className="mt-1.5 size-2 shrink-0 rounded-full bg-brand-500" style={{ opacity: isUnread ? 1 : 0.2 }} />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-body">{tip.title}</span>
                <span className="mt-0.5 block text-xs text-muted">{tip.body}</span>
              </span>
            </button>
          </li>
        );
      })}

      {serverItems.length === 0 && accountTips.length === 0 ? (
        <li className="px-4 py-10 text-center text-sm text-muted">
          All caught up! Championship wins, pattern claims, and Winner Ad updates appear here.
        </li>
      ) : null}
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
            if (serverUnread > 0) {
              window.setTimeout(() => {
                setServerUnread(0);
                setServerItems((prev) =>
                  prev.map((n) => (n.readAt ? n : { ...n, readAt: new Date().toISOString() })),
                );
                void markSudokuNotificationsRead().catch(() => {});
              }, 1000);
            }
          }
        }}
      >
        <Popover.Trigger asChild>
          <button
            type="button"
            className="relative inline-flex h-10 w-10 items-center justify-center rounded-xl border border-line bg-elev text-body transition-colors hover:bg-surface"
            aria-label={totalUnread ? `Notifications — ${totalUnread} unread` : "Notifications"}
          >
            <svg
              viewBox="0 0 24 24"
              className={cn("size-4.5", totalUnread > 0 && "bell-ring")}
              fill="none"
              aria-hidden
            >
              <path
                d="M6 9.5a6 6 0 1 1 12 0c0 4.5 1.8 6 1.8 6H4.2S6 14 6 9.5Z"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinejoin="round"
              />
              <path
                d="M10 19a2.2 2.2 0 0 0 4 0"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
              />
            </svg>
            {totalUnread > 0 ? (
              <span className="absolute -top-1.5 -right-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-danger px-1 font-mono text-[10px] font-bold text-white ring-2 ring-ink">
                {totalUnread > 9 ? "9+" : totalUnread}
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
                {headerActions}
              </div>
              <ul className="max-h-[min(26rem,70vh)] overflow-y-auto scrollbar-none">{list}</ul>
            </Popover.Content>
          </Popover.Portal>
        )}
      </Popover.Root>

      <Dialog open={open && phone} onOpenChange={setOpen}>
        <DialogContent aria-describedby={undefined}>
          <DialogHeader className="flex-row items-center justify-between gap-3">
            <DialogTitle>Notifications</DialogTitle>
            {headerActions}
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
