'use client';

import { useRouter } from 'next/navigation';
import {
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { createPortal } from 'react-dom';
import { BellIcon } from '@/components/Icons';
import type { AuthUser } from '@/lib/auth';

type Notice = {
  id: string;
  title: string;
  body: string;
  /** Account tab deep link, e.g. /account?tab=profile */
  href?: string;
};

/** Fired with the target href when a notice is opened — pages already on that route switch tabs in place. */
export const NOTICE_NAVIGATE_EVENT = 'wpseemol:notice-navigate';

const READ_KEY = 'wpseemol_account_notices_read';
const PHONE_QUERY = '(max-width: 639px)';

function loadReadIds(): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = localStorage.getItem(READ_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed)
      ? new Set(parsed.filter((x) => typeof x === 'string'))
      : new Set();
  } catch {
    return new Set();
  }
}

function saveReadIds(ids: Set<string>) {
  localStorage.setItem(READ_KEY, JSON.stringify([...ids]));
}

function subscribePhone(cb: () => void) {
  const mq = window.matchMedia(PHONE_QUERY);
  mq.addEventListener('change', cb);
  return () => mq.removeEventListener('change', cb);
}

function usePhone() {
  return useSyncExternalStore(
    subscribePhone,
    () => window.matchMedia(PHONE_QUERY).matches,
    () => false,
  );
}

export function buildAccountNotices(user: AuthUser): Notice[] {
  const list: Notice[] = [];
  if (!user.username) {
    list.push({
      id: 'set-username',
      title: 'Choose a username',
      body: 'Add a public username so your profile feels complete.',
      href: '/account?tab=profile',
    });
  }
  if (!user.imageUrl) {
    list.push({
      id: 'upload-photo',
      title: 'Upload a profile photo',
      body: 'Replace the Gmail image with your own (crop + compress first).',
      href: '/account?tab=photo',
    });
  }
  list.push({
    id: 'welcome',
    title: 'Welcome to your dashboard',
    body: 'Manage profile, photo, and session from this page.',
    href: '/account',
  });
  if (user.role === 'admin') {
    list.push({
      id: 'admin-role',
      title: 'Admin access',
      body: 'Your account has the admin role on this site.',
      href: '/account',
    });
  }
  return list;
}

type Props = {
  user: AuthUser;
  className?: string;
};

export default function NotificationBell({ user, className = '' }: Props) {
  const router = useRouter();
  const panelId = useId();
  const btnRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [readIds, setReadIds] = useState<Set<string>>(() => new Set());
  const phone = usePhone();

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
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  // Phone sheet is modal: keep the page still behind it.
  useEffect(() => {
    if (!open || !phone) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open, phone]);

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
    router.push(n.href);
    window.dispatchEvent(
      new CustomEvent<string>(NOTICE_NAVIGATE_EVENT, { detail: n.href }),
    );
  };

  const header = (
    <div className="flex items-center justify-between border-b px-4 py-3">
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
  );

  const list = (
    <ul className="max-h-80 overflow-y-auto overscroll-contain max-sm:max-h-[60vh]">
      {notices.map((n) => {
        const unreadItem = !readIds.has(n.id);
        return (
          <li key={n.id} className="border-b last:border-b-0">
            <button
              type="button"
              className={`block w-full px-4 py-3 text-left transition-colors hover:bg-surface max-sm:py-4 ${
                unreadItem ? 'bg-brand-500/5' : ''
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
                  <span className="mt-0.5 block text-xs text-muted max-sm:text-[13px]">
                    {n.body}
                  </span>
                </span>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );

  return (
    <div className={`relative ${className}`}>
      <button
        ref={btnRef}
        type="button"
        className="relative grid h-10 w-10 place-items-center rounded-full border bg-elev text-body transition-colors hover:border-brand-500/50"
        aria-label={
          unreadCount
            ? `${unreadCount} unread notifications`
            : 'Notifications'
        }
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((v) => !v)}
      >
        <BellIcon width={18} height={18} />
        {unreadCount > 0 ? (
          <span className="absolute top-1 right-1 grid h-4 min-w-4 place-items-center rounded-full bg-brand-500 px-1 font-mono text-[10px] leading-none text-white">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        ) : null}
      </button>

      {open && !phone ? (
        <div
          ref={panelRef}
          id={panelId}
          role="region"
          aria-label="Notifications"
          className="absolute top-[calc(100%+0.5rem)] right-0 z-50 w-88 overflow-hidden rounded-2xl border bg-elev shadow-xl"
        >
          {header}
          {list}
        </div>
      ) : null}

      {/* Phone: bottom sheet. Portalled to <body> — the site header is transformed,
          which would otherwise pin a fixed panel to the header instead of the screen. */}
      {open && phone
        ? createPortal(
            <div className="fixed inset-0 z-90">
              <button
                type="button"
                aria-label="Close notifications"
                onClick={() => setOpen(false)}
                className="sheet-fade absolute inset-0 bg-black/60"
              />
              <div
                ref={panelRef}
                id={panelId}
                role="dialog"
                aria-modal="true"
                aria-label="Notifications"
                className="sheet-up absolute inset-x-0 bottom-0 overflow-hidden rounded-t-3xl border-t bg-elev pb-[env(safe-area-inset-bottom)] shadow-2xl"
              >
                <div
                  aria-hidden
                  className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-line"
                />
                {header}
                {list}
                <div className="p-3">
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    className="h-12 w-full rounded-2xl border bg-surface text-[15px] font-medium text-body active:bg-line/40"
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
