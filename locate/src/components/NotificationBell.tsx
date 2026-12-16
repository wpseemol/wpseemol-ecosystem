"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import type { AuthUser } from "@/lib/auth";

type Notice = {
  id: string;
  title: string;
  body: string;
  /** Account tab deep link, e.g. /account?tab=profile */
  href?: string;
};

const READ_KEY = "locate_account_notices_read";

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
  if (user.role === "admin") {
    list.push({
      id: "admin-role",
      title: "Admin access",
      body: "Your account has the admin role on this site.",
      href: "/account",
    });
  }
  return list;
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
  /** Called when a notice navigates (e.g. switch account tab). */
  onNavigate?: (href: string) => void;
};

export default function NotificationBell({
  user,
  className = "",
  onNavigate,
}: Props) {
  const router = useRouter();
  const panelId = useId();
  const btnRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [readIds, setReadIds] = useState<Set<string>>(() => new Set());

  const notices = buildAccountNotices(user);
  const unread = notices.filter((n) => !readIds.has(n.id));
  const unreadCount = unread.length;

  useEffect(() => {
    setReadIds(loadReadIds());
  }, [user.id]);

  useEffect(() => {
    if (!open) return;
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
  }, [open]);

  const markAllRead = () => {
    const next = new Set(readIds);
    for (const n of notices) next.add(n.id);
    setReadIds(next);
    saveReadIds(next);
  };

  const markRead = (id: string) => {
    const next = new Set(readIds);
    next.add(id);
    setReadIds(next);
    saveReadIds(next);
  };

  const handleNotice = (n: Notice) => {
    markRead(n.id);
    setOpen(false);
    if (!n.href) return;
    if (onNavigate) {
      onNavigate(n.href);
      return;
    }
    router.push(n.href);
  };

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

      {open ? (
        <div
          ref={panelRef}
          id={panelId}
          role="region"
          aria-label="Notifications"
          className="absolute top-[calc(100%+0.5rem)] right-0 z-50 w-[min(100vw-2rem,22rem)] overflow-hidden rounded-2xl border border-line bg-elev shadow-xl"
        >
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <p className="text-sm font-semibold">Notifications</p>
            {unreadCount > 0 ? (
              <button
                type="button"
                className="font-mono text-2xs text-brand-ink hover:underline"
                onClick={markAllRead}
              >
                Mark all read
              </button>
            ) : null}
          </div>
          <ul className="max-h-80 overflow-y-auto">
            {notices.map((n) => {
              const unreadItem = !readIds.has(n.id);
              return (
                <li key={n.id} className="border-b border-line last:border-b-0">
                  <button
                    type="button"
                    className={`block w-full px-4 py-3 text-left transition-colors hover:bg-surface ${
                      unreadItem ? "bg-brand-500/5" : ""
                    }`}
                    onClick={() => handleNotice(n)}
                  >
                    <span className="flex items-start gap-2">
                      {unreadItem ? (
                        <span
                          className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500"
                          aria-hidden
                        />
                      ) : (
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0" />
                      )}
                      <span className="min-w-0">
                        <span className="block text-sm font-medium">
                          {n.title}
                        </span>
                        <span className="mt-0.5 block text-xs text-muted">
                          {n.body}
                        </span>
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
