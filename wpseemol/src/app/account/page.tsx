'use client';

import Link from 'next/link';
import {
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
  type ChangeEvent,
} from 'react';
import { useAuth } from '@/components/AuthProvider';
import FlairButton from '@/components/FlairButton';
import ImageSaveForWebModal from '@/components/ImageSaveForWebModal';
import UserAvatar from '@/components/UserAvatar';
import { BellIcon } from '@/components/Icons';
import {
  displayName,
  googleLoginUrl,
  updateProfile,
  uploadAvatar,
} from '@/lib/auth';

type Tab = 'overview' | 'profile' | 'photo' | 'security';

type Notice = {
  id: string;
  title: string;
  body: string;
  href?: string;
};

const READ_KEY = 'wpseemol_account_notices_read';

function loadReadIds(): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = localStorage.getItem(READ_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? new Set(parsed.filter((x) => typeof x === 'string')) : new Set();
  } catch {
    return new Set();
  }
}

function saveReadIds(ids: Set<string>) {
  localStorage.setItem(READ_KEY, JSON.stringify([...ids]));
}

function buildNotices(user: {
  username: string | null;
  imageUrl: string | null;
  role: string;
}): Notice[] {
  const list: Notice[] = [];
  if (!user.username) {
    list.push({
      id: 'set-username',
      title: 'Choose a username',
      body: 'Add a public username so your profile feels complete.',
      href: '#profile',
    });
  }
  if (!user.imageUrl) {
    list.push({
      id: 'upload-photo',
      title: 'Upload a profile photo',
      body: 'Replace the Gmail image with your own (crop + compress first).',
      href: '#photo',
    });
  }
  list.push({
    id: 'welcome',
    title: 'Welcome to your dashboard',
    body: 'Manage profile, photo, and session from this page.',
  });
  if (user.role === 'admin') {
    list.push({
      id: 'admin-role',
      title: 'Admin access',
      body: 'Your account has the admin role on this site.',
    });
  }
  return list;
}

const TABS: { id: Tab; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'profile', label: 'Profile' },
  { id: 'photo', label: 'Photo' },
  { id: 'security', label: 'Security' },
];

export default function AccountPage() {
  const { user, loading, logout, setUser, refresh } = useAuth();
  const [username, setUsername] = useState('');
  const [status, setStatus] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [tab, setTab] = useState<Tab>('overview');
  const [noticesOpen, setNoticesOpen] = useState(false);
  const [readIds, setReadIds] = useState<Set<string>>(() => new Set());
  const noticePanelId = useId();
  const noticeBtnRef = useRef<HTMLButtonElement>(null);
  const noticePanelRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setReadIds(loadReadIds());
  }, []);

  useEffect(() => {
    if (!user) return;
    setUsername(user.username || '');
  }, [user]);

  useEffect(() => {
    if (!noticesOpen) return;
    const onDoc = (e: MouseEvent) => {
      const t = e.target as Node;
      if (noticePanelRef.current?.contains(t)) return;
      if (noticeBtnRef.current?.contains(t)) return;
      setNoticesOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setNoticesOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      window.removeEventListener('keydown', onKey);
    };
  }, [noticesOpen]);

  if (loading) {
    return (
      <section className="mx-auto w-full max-w-3xl px-5 py-24 text-center text-muted sm:px-6">
        Loading dashboard…
      </section>
    );
  }

  if (!user) {
    return (
      <section className="mx-auto flex min-h-[60vh] w-full max-w-3xl flex-col items-center justify-center px-5 py-24 sm:px-6">
        <p className="font-mono text-2xs tracking-[0.2em] text-muted uppercase">
          /account
        </p>
        <h1 className="mt-3 font-display text-3xl font-bold">Account</h1>
        <p className="mt-3 text-muted">
          Sign in with Google to open your dashboard.
        </p>
        <FlairButton
          href={googleLoginUrl('wpseemol')}
          variant="ghost"
          className="mt-8"
        >
          Continue with Google
        </FlairButton>
      </section>
    );
  }

  const isAdmin = user.role === 'admin';

  const notices = buildNotices(user);
  const unread = notices.filter((n) => !readIds.has(n.id));
  const unreadCount = unread.length;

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

  const goTab = (next: Tab) => {
    setTab(next);
    setNoticesOpen(false);
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatus(null);
    try {
      const next = await updateProfile({
        username: username.trim() || null,
      });
      setUser(next);
      setStatus('Profile saved.');
      await refresh();
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Could not save.');
    } finally {
      setSaving(false);
    }
  };

  const onPickImage = (file: File | null) => {
    if (!file) return;
    setStatus(null);
    setPendingFile(file);
  };

  const onConfirmOptimized = async (file: File) => {
    setUploading(true);
    setStatus(null);
    try {
      const { user: next } = await uploadAvatar(file);
      setUser(next);
      setPendingFile(null);
      setStatus('Photo updated.');
      await refresh();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Upload failed.';
      setStatus(message);
      throw err instanceof Error ? err : new Error(message);
    } finally {
      setUploading(false);
    }
  };

  const clearCustomImage = async () => {
    setSaving(true);
    setStatus(null);
    try {
      const next = await updateProfile({ imageUrl: null });
      setUser(next);
      setStatus('Restored Gmail photo.');
      await refresh();
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Could not restore photo.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="mx-auto w-full max-w-4xl px-5 py-10 sm:px-6 sm:py-14">
      {/* Dashboard top bar */}
      <header className="flex flex-wrap items-center justify-between gap-4 border-b pb-6">
        <div className="min-w-0">
          <p className="font-mono text-2xs tracking-[0.2em] text-muted uppercase">
            /account · dashboard
          </p>
          <h1 className="mt-2 font-display text-3xl font-bold tracking-tight sm:text-4xl">
            Hello, {displayName(user)}
          </h1>
          <p className="mt-1.5 text-sm text-muted">
            Manage your profile, photo, and session.
          </p>
        </div>

        <div className="relative flex items-center gap-2">
          <button
            ref={noticeBtnRef}
            type="button"
            className="relative grid h-11 w-11 place-items-center rounded-full border bg-elev text-body transition-colors hover:border-brand-500/50"
            aria-label={
              unreadCount
                ? `${unreadCount} unread notifications`
                : 'Notifications'
            }
            aria-expanded={noticesOpen}
            aria-controls={noticePanelId}
            onClick={() => setNoticesOpen((v) => !v)}
          >
            <BellIcon width={20} height={20} />
            {unreadCount > 0 ? (
              <span className="absolute top-1.5 right-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-brand-500 px-1 font-mono text-[10px] leading-none text-white">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            ) : null}
          </button>

          {noticesOpen ? (
            <div
              ref={noticePanelRef}
              id={noticePanelId}
              role="region"
              aria-label="Notifications"
              className="absolute top-[calc(100%+0.5rem)] right-0 z-40 w-[min(100vw-2rem,22rem)] overflow-hidden rounded-2xl border bg-elev shadow-xl"
            >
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
              <ul className="max-h-80 overflow-y-auto">
                {notices.length === 0 ? (
                  <li className="px-4 py-8 text-center text-sm text-muted">
                    You&apos;re all caught up.
                  </li>
                ) : (
                  notices.map((n) => {
                    const unreadItem = !readIds.has(n.id);
                    return (
                      <li key={n.id} className="border-b last:border-b-0">
                        <button
                          type="button"
                          className={`block w-full px-4 py-3 text-left transition-colors hover:bg-surface ${
                            unreadItem ? 'bg-brand-500/5' : ''
                          }`}
                          onClick={() => {
                            markRead(n.id);
                            if (n.href === '#profile') goTab('profile');
                            else if (n.href === '#photo') goTab('photo');
                            else setNoticesOpen(false);
                          }}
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
                  })
                )}
              </ul>
            </div>
          ) : null}

          <UserAvatar
            src={user.image}
            name={displayName(user)}
            size={44}
            className="border"
          />
        </div>
      </header>

      <div className="mt-8 grid gap-6 lg:grid-cols-[13rem_1fr]">
        {/* Side nav */}
        <nav
          aria-label="Account sections"
          className="flex gap-2 overflow-x-auto lg:flex-col lg:overflow-visible"
        >
          {TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => goTab(item.id)}
              className={`shrink-0 rounded-xl border px-3.5 py-2.5 text-left text-sm transition-colors ${
                tab === item.id
                  ? 'border-brand-500 bg-brand-500/10 font-medium text-body'
                  : 'bg-elev text-muted hover:text-body'
              }`}
            >
              {item.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => void logout()}
            className="shrink-0 rounded-xl border bg-elev px-3.5 py-2.5 text-left text-sm text-muted hover:text-danger lg:mt-auto"
          >
            Log out
          </button>
        </nav>

        {/* Main panel */}
        <div className="min-w-0 space-y-6">
          {status ? (
            <p
              className="rounded-xl border border-brand-500/30 bg-brand-500/5 px-4 py-3 text-sm"
              role="status"
            >
              {status}
            </p>
          ) : null}

          {tab === 'overview' ? (
            <>
              <div
                className={`grid gap-4 ${
                  isAdmin ? 'sm:grid-cols-3' : 'sm:grid-cols-2'
                }`}
              >
                {isAdmin ? (
                  <div className="rounded-2xl border bg-elev p-4">
                    <p className="font-mono text-2xs tracking-[0.14em] text-muted uppercase">
                      Role
                    </p>
                    <p className="mt-2 font-display text-xl font-semibold capitalize">
                      {user.role}
                    </p>
                  </div>
                ) : null}
                <div className="rounded-2xl border bg-elev p-4">
                  <p className="font-mono text-2xs tracking-[0.14em] text-muted uppercase">
                    Username
                  </p>
                  <p className="mt-2 truncate font-display text-xl font-semibold">
                    {user.username || 'Not set'}
                  </p>
                </div>
                <div className="rounded-2xl border bg-elev p-4">
                  <p className="font-mono text-2xs tracking-[0.14em] text-muted uppercase">
                    Photo
                  </p>
                  <p className="mt-2 font-display text-xl font-semibold">
                    {user.imageUrl ? 'Custom' : 'Gmail'}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4 rounded-2xl border bg-elev p-5">
                <UserAvatar
                  src={user.image}
                  name={displayName(user)}
                  size={72}
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-lg font-semibold">
                    {displayName(user)}
                  </p>
                  <p className="truncate text-sm text-muted">{user.email}</p>
                  <p className="mt-1 text-xs text-muted">
                    Gmail name: {user.name || '—'}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <FlairButton
                    type="button"
                    variant="primary"
                    className="px-4! py-2! text-sm!"
                    onClick={() => goTab('profile')}
                  >
                    Edit profile
                  </FlairButton>
                  <FlairButton
                    type="button"
                    variant="stroke"
                    className="px-4! py-2! text-sm!"
                    onClick={() => goTab('photo')}
                  >
                    Change photo
                  </FlairButton>
                </div>
              </div>

              {unreadCount > 0 ? (
                <div className="rounded-2xl border border-dashed border-brand-500/40 bg-surface p-5">
                  <p className="text-sm font-medium">
                    {unreadCount} open notification
                    {unreadCount === 1 ? '' : 's'}
                  </p>
                  <p className="mt-1 text-sm text-muted">
                    Tap the bell to review tips for your account.
                  </p>
                </div>
              ) : null}
            </>
          ) : null}

          {tab === 'profile' ? (
            <form
              id="profile"
              onSubmit={onSubmit}
              className="space-y-5 rounded-2xl border bg-elev p-5 sm:p-6"
            >
              <div>
                <h2 className="font-display text-xl font-bold">Profile</h2>
                <p className="mt-1 text-sm text-muted">
                  Defaults come from Gmail. Username is optional.
                </p>
              </div>
              <label className="block">
                <span className="text-sm font-medium">Username</span>
                <input
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="e.g. seemol"
                  className="mt-2 w-full rounded-xl border bg-surface px-4 py-3 text-sm outline-none focus:border-brand-500"
                  autoComplete="username"
                />
              </label>
              <label className="block">
                <span className="text-sm font-medium">Email</span>
                <input
                  value={user.email}
                  readOnly
                  className="mt-2 w-full rounded-xl border bg-surface px-4 py-3 text-sm text-muted outline-none"
                />
              </label>
              <FlairButton type="submit" variant="primary" disabled={saving}>
                {saving ? 'Saving…' : 'Save profile'}
              </FlairButton>
            </form>
          ) : null}

          {tab === 'photo' ? (
            <div
              id="photo"
              className="space-y-5 rounded-2xl border bg-elev p-5 sm:p-6"
            >
              <div>
                <h2 className="font-display text-xl font-bold">Profile photo</h2>
                <p className="mt-1 text-sm text-muted">
                  Crop, resize, and set quality before upload (max 2&nbsp;MB).
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-5">
                <UserAvatar
                  src={user.image}
                  name={displayName(user)}
                  size={96}
                />
                <div className="flex flex-wrap items-center gap-3">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    className="sr-only"
                    disabled={uploading}
                    onChange={(e: ChangeEvent<HTMLInputElement>) => {
                      onPickImage(e.target.files?.[0] ?? null);
                      e.target.value = '';
                    }}
                  />
                  <FlairButton
                    type="button"
                    variant="ghost"
                    className="px-4! py-2! text-sm!"
                    disabled={uploading}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    {uploading ? 'Uploading…' : 'Upload image'}
                  </FlairButton>
                  {user.imageUrl ? (
                    <FlairButton
                      type="button"
                      variant="stroke"
                      className="px-4! py-2! text-sm!"
                      disabled={saving}
                      onClick={() => void clearCustomImage()}
                    >
                      Use Gmail photo
                    </FlairButton>
                  ) : null}
                </div>
              </div>
            </div>
          ) : null}

          {tab === 'security' ? (
            <div className="space-y-5 rounded-2xl border bg-elev p-5 sm:p-6">
              <div>
                <h2 className="font-display text-xl font-bold">Security</h2>
                <p className="mt-1 text-sm text-muted">
                  wpseemol sign-in is Google-only. End your session anytime.
                </p>
              </div>
              <dl
                className={`grid gap-3 text-sm ${
                  isAdmin ? 'sm:grid-cols-2' : ''
                }`}
              >
                <div className="rounded-xl border bg-surface px-4 py-3">
                  <dt className="text-muted">Sign-in method</dt>
                  <dd className="mt-1 font-medium">Google OAuth</dd>
                </div>
                {isAdmin ? (
                  <div className="rounded-xl border bg-surface px-4 py-3">
                    <dt className="text-muted">Role</dt>
                    <dd className="mt-1 font-medium capitalize">{user.role}</dd>
                  </div>
                ) : null}
              </dl>
              <FlairButton
                type="button"
                variant="stroke"
                onClick={() => void logout()}
              >
                Log out
              </FlairButton>
            </div>
          ) : null}

          <Link
            href="/"
            className="inline-block text-sm text-muted hover:text-body"
          >
            ← Back home
          </Link>
        </div>
      </div>

      {pendingFile ? (
        <ImageSaveForWebModal
          file={pendingFile}
          onCancel={() => {
            if (!uploading) setPendingFile(null);
          }}
          onConfirm={onConfirmOptimized}
        />
      ) : null}
    </section>
  );
}
