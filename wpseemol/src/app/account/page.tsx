'use client';

import Link from 'next/link';
import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ChangeEvent,
} from 'react';
import { useAuth } from '@/components/AuthProvider';
import FlairButton from '@/components/FlairButton';
import ImageSaveForWebModal from '@/components/ImageSaveForWebModal';
import NotificationBell, {
  buildAccountNotices,
} from '@/components/NotificationBell';
import ThemeToggle from '@/components/ThemeToggle';
import UserAvatar from '@/components/UserAvatar';
import {
  displayName,
  googleLoginUrl,
  updateProfile,
  uploadAvatar,
} from '@/lib/auth';

type Tab = 'overview' | 'profile' | 'photo' | 'security';

const TABS: { id: Tab; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'profile', label: 'Profile' },
  { id: 'photo', label: 'Photo' },
  { id: 'security', label: 'Security' },
];

const TAB_IDS = new Set<string>(TABS.map((t) => t.id));

function parseTabParam(raw: string | null): Tab | null {
  if (!raw || !TAB_IDS.has(raw)) return null;
  return raw as Tab;
}

export default function AccountPage() {
  const { user, loading, logout, setUser, refresh } = useAuth();
  const [username, setUsername] = useState('');
  const [status, setStatus] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [tab, setTab] = useState<Tab>('overview');
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!user) return;
    setUsername(user.username || '');
  }, [user]);

  useEffect(() => {
    const fromUrl = parseTabParam(
      new URLSearchParams(window.location.search).get('tab'),
    );
    if (fromUrl) setTab(fromUrl);
  }, []);

  if (loading) {
    return (
      <section className="shell py-24 text-center text-muted">
        Loading dashboard…
      </section>
    );
  }

  if (!user) {
    return (
      <section className="shell flex min-h-[60vh] flex-col items-center justify-center py-24">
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
  const tipCount = buildAccountNotices(user).filter((n) =>
    n.id === 'set-username' || n.id === 'upload-photo',
  ).length;

  const goTab = (next: Tab) => {
    setTab(next);
    const url = new URL(window.location.href);
    if (next === 'overview') url.searchParams.delete('tab');
    else url.searchParams.set('tab', next);
    window.history.replaceState({}, '', url.pathname + url.search);
  };

  const onNoticeNavigate = (href: string) => {
    try {
      const next = parseTabParam(new URL(href, window.location.origin).searchParams.get('tab'));
      if (next) goTab(next);
      else goTab('overview');
    } catch {
      goTab('overview');
    }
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
      await refresh();
      if (next.googleImageUrl) {
        setStatus('Restored Gmail photo.');
      } else {
        setStatus(
          'Custom photo cleared. No Gmail photo on file — showing letter avatar.',
        );
      }
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Could not restore photo.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="shell pt-28 pb-16 sm:pt-36 sm:pb-24">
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

        <div className="flex items-center gap-2">
          <ThemeToggle className="h-11! w-11!" />
          <NotificationBell
            user={user}
            onNavigate={onNoticeNavigate}
          />
          <UserAvatar
            src={user.image}
            name={user.name || displayName(user)}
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
                  name={user.name || displayName(user)}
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

              {tipCount > 0 ? (
                <div className="rounded-2xl border border-dashed border-brand-500/40 bg-surface p-5">
                  <p className="text-sm font-medium">
                    {tipCount} profile tip{tipCount === 1 ? '' : 's'}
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
                  Crop, resize, and set quality before upload (max 100&nbsp;KB —
                  plenty for a sharp avatar, cheaper to store).
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-5">
                <UserAvatar
                  src={user.image}
                  name={user.name || displayName(user)}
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
                      {user.googleImageUrl
                        ? 'Use Gmail photo'
                        : 'Clear custom photo'}
                    </FlairButton>
                  ) : null}
                </div>
              </div>
              <p className="text-xs text-muted">
                No photo? We show the first letter of your name as your avatar
                until you upload one from here.
              </p>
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
