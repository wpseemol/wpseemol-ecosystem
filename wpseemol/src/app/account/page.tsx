'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ChangeEvent,
} from 'react';
import { useAuth } from '@/components/AuthProvider';
import { ContactLinksForm } from '@/components/ContactLinksForm';
import FlairButton from '@/components/FlairButton';
import ImageSaveForWebModal, {
  type ImageUploadContext,
  type SavedImageMeta,
} from '@/components/ImageSaveForWebModal';
import {
  buildAccountNotices,
  NOTICE_NAVIGATE_EVENT,
} from '@/components/NotificationBell';
import ThemeToggle from '@/components/ThemeToggle';
import UserAvatar from '@/components/UserAvatar';
import {
  displayName,
  updateProfile,
  uploadAvatar,
} from '@/lib/auth';
import {
  PROFILE_SOURCE,
  splitFullName,
  validateNamePart,
  validateProfileSourceFile,
  validateProfileUploadFile,
  validateUsername,
} from '@/lib/validate-profile';

const ADMIN_DASHBOARD_URL =
  process.env.NEXT_PUBLIC_ADMIN_URL ||
  (process.env.NODE_ENV === 'production'
    ? 'https://admin.wpseemol.site'
    : 'http://localhost:3003');

/** The dashboard is its own site (own login), so go through Google admin sign-in — one click, no password. */
const ADMIN_SIGN_IN_URL = process.env.NEXT_PUBLIC_API_URL
  ? `${process.env.NEXT_PUBLIC_API_URL.replace(/\/+$/, '')}/v1/auth/google?level=admin`
  : ADMIN_DASHBOARD_URL;

type Tab = 'overview' | 'profile' | 'photo' | 'security';

const TABS: { id: Tab; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'profile', label: 'Profile' },
  { id: 'photo', label: 'Photo' },
  { id: 'security', label: 'Security' },
];

const TAB_IDS = new Set<string>(TABS.map((t) => t.id));

function LogoutIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width={20}
      height={20}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M14 4h3.5A1.5 1.5 0 0 1 19 5.5v13a1.5 1.5 0 0 1-1.5 1.5H14" />
      <path d="M10 16.5 5.5 12 10 7.5M5.5 12H15" />
    </svg>
  );
}

function TabIcon({ id }: { id: Tab }) {
  const common = {
    viewBox: '0 0 24 24',
    width: 24,
    height: 24,
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.8,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
  };
  if (id === 'overview') {
    return (
      <svg {...common}>
        <rect x="3.5" y="3.5" width="7" height="7" rx="1.8" />
        <rect x="13.5" y="3.5" width="7" height="7" rx="1.8" />
        <rect x="3.5" y="13.5" width="7" height="7" rx="1.8" />
        <rect x="13.5" y="13.5" width="7" height="7" rx="1.8" />
      </svg>
    );
  }
  if (id === 'profile') {
    return (
      <svg {...common}>
        <circle cx="12" cy="8" r="4" />
        <path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" />
      </svg>
    );
  }
  if (id === 'photo') {
    return (
      <svg {...common}>
        <rect x="3" y="5" width="18" height="14" rx="2.5" />
        <circle cx="9" cy="10.5" r="1.8" />
        <path d="m4 17 5-4.5 4 3.5 3-2.5 4 3.5" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <path d="M12 3 4.5 6v5.5c0 4.5 3 8 7.5 9.5 4.5-1.5 7.5-5 7.5-9.5V6L12 3Z" />
      <path d="m9 12 2.2 2.2L15.5 10" />
    </svg>
  );
}

function parseTabParam(raw: string | null): Tab | null {
  if (!raw || !TAB_IDS.has(raw)) return null;
  return raw as Tab;
}

export default function AccountPage() {
  const router = useRouter();
  const { user, loading, logout, setUser, refresh } = useAuth();
  const [username, setUsername] = useState('');
  const [usernameError, setUsernameError] = useState<string | null>(null);
  const [firstName, setFirstName] = useState('');
  const [middleName, setMiddleName] = useState('');
  const [skipMiddleName, setSkipMiddleName] = useState(true);
  const [lastName, setLastName] = useState('');
  const [firstNameError, setFirstNameError] = useState<string | null>(null);
  const [lastNameError, setLastNameError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [tab, setTab] = useState<Tab>('overview');
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (loading) return;
    if (!user) {
      const next = `${window.location.pathname}${window.location.search}`;
      router.replace(`/login?next=${encodeURIComponent(next)}`);
    }
  }, [loading, user, router]);

  useEffect(() => {
    if (!user) return;
    setUsername(user.username || '');
    if (user.firstName || user.lastName) {
      setFirstName(user.firstName || '');
      setMiddleName(user.middleName || '');
      setLastName(user.lastName || '');
      setSkipMiddleName(!user.middleName);
    } else {
      const split = splitFullName(user.name);
      setFirstName(split.firstName);
      setMiddleName(split.middleName);
      setLastName(split.lastName);
      setSkipMiddleName(!split.middleName);
    }
    setFirstNameError(null);
    setLastNameError(null);
  }, [user]);

  useEffect(() => {
    const fromUrl = parseTabParam(
      new URLSearchParams(window.location.search).get('tab'),
    );
    if (fromUrl) setTab(fromUrl);
    const onNotice = (e: Event) => {
      const url = new URL((e as CustomEvent<string>).detail, window.location.origin);
      if (url.pathname !== '/account') return;
      setTab(parseTabParam(url.searchParams.get('tab')) ?? 'overview');
    };
    window.addEventListener(NOTICE_NAVIGATE_EVENT, onNotice);
    return () => window.removeEventListener(NOTICE_NAVIGATE_EVENT, onNotice);
  }, []);

  if (loading || !user) {
    return (
      <section className="shell py-24 text-center text-muted">
        {loading ? 'Loading dashboard…' : 'Redirecting to login…'}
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

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setStatus(null);
    const checked = validateUsername(username);
    const first = validateNamePart(firstName, 'First name', { required: true });
    const middle = skipMiddleName
      ? { ok: true as const, value: null as string | null }
      : validateNamePart(middleName, 'Middle name', { required: false });
    const last = validateNamePart(lastName, 'Last name', { required: true });
    setUsernameError(checked.ok ? null : checked.error || null);
    setFirstNameError(first.ok ? null : first.error || null);
    setLastNameError(last.ok ? null : last.error || null);
    if (!checked.ok || !first.ok || !middle.ok || !last.ok) return;
    setSaving(true);
    try {
      const next = await updateProfile({
        username: checked.value,
        firstName: first.value!,
        middleName: skipMiddleName ? null : middle.value,
        lastName: last.value!,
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
    const err = validateProfileSourceFile(file);
    if (err) {
      setStatus(err);
      return;
    }
    setPendingFile(file);
  };

  const onConfirmOptimized = async (
    file: File,
    _meta: SavedImageMeta,
    { onProgress }: ImageUploadContext,
  ) => {
    const err = validateProfileUploadFile(file);
    if (err) {
      setStatus(err);
      throw new Error(err);
    }
    setUploading(true);
    setStatus(null);
    try {
      const { user: next } = await uploadAvatar(file, onProgress);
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

  return (
    <section className="shell pt-24 pb-32 sm:pt-36 lg:pb-24">
      {/* Dashboard top bar — phone: profile row like an app; desktop: title + actions */}
      <header className="flex items-center justify-between gap-3 border-b pb-5 sm:pb-6">
        <div className="flex min-w-0 items-center gap-3.5">
          <UserAvatar
            src={user.image}
            name={user.name || displayName(user)}
            size={48}
            className="border sm:hidden"
          />
          <div className="min-w-0">
            <p className="font-mono text-2xs tracking-[0.2em] text-muted uppercase max-sm:hidden">
              /account · dashboard
            </p>
            <h1 className="truncate font-display text-2xl font-bold tracking-tight sm:mt-2 sm:text-4xl">
              Hello, {displayName(user)}
            </h1>
            <p className="mt-1.5 text-sm text-muted max-sm:hidden">
              Manage your profile, photo, and session.
            </p>
            <p className="mt-0.5 truncate text-xs text-muted sm:hidden">
              {user.email}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <ThemeToggle className="h-11! w-11!" />
          <UserAvatar
            src={user.image}
            name={user.name || displayName(user)}
            size={44}
            className="border max-sm:hidden"
          />
          <button
            type="button"
            onClick={() => void logout()}
            aria-label="Log out"
            title="Log out"
            className="grid h-10 w-10 place-items-center rounded-full border bg-elev text-danger transition-colors active:scale-95 lg:hidden"
          >
            <LogoutIcon />
          </button>
        </div>
      </header>

      <div className="mt-8 grid gap-6 lg:grid-cols-[13rem_1fr]">
        {/* Side nav */}
        <nav
          aria-label="Account sections"
          className="hidden gap-2 lg:flex lg:flex-col"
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

              {isAdmin ? (
                <a
                  href={ADMIN_SIGN_IN_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex items-center justify-between gap-4 rounded-2xl border border-brand-500/40 bg-brand-500/5 p-5 transition-colors hover:border-brand-500"
                >
                  <div className="min-w-0">
                    <p className="font-mono text-2xs tracking-[0.14em] text-muted uppercase">
                      Admin only
                    </p>
                    <p className="mt-1 font-display text-lg font-semibold">
                      Admin dashboard
                    </p>
                    <p className="mt-0.5 truncate text-sm text-muted">
                      Users, ads and contact messages ·{' '}
                      {ADMIN_DASHBOARD_URL.replace(/^https?:\/\//, '')}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors group-hover:bg-brand-500">
                    Open ↗
                  </span>
                </a>
              ) : null}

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
                  Name defaults from Gmail. Middle name is optional. Username is
                  optional.
                </p>
              </div>
              <div className="grid gap-4 sm:grid-cols-3">
                <label className="block">
                  <span className="text-sm font-medium">First name</span>
                  <input
                    value={firstName}
                    onChange={(e) => {
                      const next = e.target.value;
                      setFirstName(next);
                      const checked = validateNamePart(next, 'First name', {
                        required: true,
                      });
                      setFirstNameError(
                        checked.ok ? null : checked.error || null,
                      );
                    }}
                    placeholder="Seemol"
                    maxLength={60}
                    required
                    className={`mt-2 w-full rounded-xl border bg-surface px-4 py-3 text-sm outline-none focus:border-brand-500 ${
                      firstNameError ? 'border-danger' : ''
                    }`}
                    autoComplete="given-name"
                    aria-invalid={Boolean(firstNameError)}
                  />
                  {firstNameError ? (
                    <span className="mt-1.5 block text-xs text-danger" role="alert">
                      {firstNameError}
                    </span>
                  ) : null}
                </label>
                <div className="block">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium">Middle name</span>
                    <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-muted">
                      <input
                        type="checkbox"
                        checked={skipMiddleName}
                        onChange={(e) => {
                          const skip = e.target.checked;
                          setSkipMiddleName(skip);
                          if (skip) setMiddleName('');
                        }}
                        className="size-4 rounded border accent-brand-500"
                      />
                      Skip
                    </label>
                  </div>
                  <input
                    value={middleName}
                    onChange={(e) => setMiddleName(e.target.value)}
                    placeholder={
                      skipMiddleName ? 'Skipped' : 'e.g. Kumar'
                    }
                    maxLength={60}
                    disabled={skipMiddleName}
                    className="mt-2 w-full rounded-xl border bg-surface px-4 py-3 text-sm outline-none focus:border-brand-500 disabled:cursor-not-allowed disabled:opacity-50"
                    autoComplete="additional-name"
                  />
                </div>
                <label className="block">
                  <span className="text-sm font-medium">Last name</span>
                  <input
                    value={lastName}
                    onChange={(e) => {
                      const next = e.target.value;
                      setLastName(next);
                      const checked = validateNamePart(next, 'Last name', {
                        required: true,
                      });
                      setLastNameError(
                        checked.ok ? null : checked.error || null,
                      );
                    }}
                    placeholder="Chakroborti"
                    maxLength={60}
                    required
                    className={`mt-2 w-full rounded-xl border bg-surface px-4 py-3 text-sm outline-none focus:border-brand-500 ${
                      lastNameError ? 'border-danger' : ''
                    }`}
                    autoComplete="family-name"
                    aria-invalid={Boolean(lastNameError)}
                  />
                  {lastNameError ? (
                    <span className="mt-1.5 block text-xs text-danger" role="alert">
                      {lastNameError}
                    </span>
                  ) : null}
                </label>
              </div>
              <label className="block">
                <span className="text-sm font-medium">Username</span>
                <input
                  value={username}
                  onChange={(e) => {
                    const next = e.target.value;
                    setUsername(next);
                    const checked = validateUsername(next);
                    setUsernameError(checked.ok ? null : checked.error || null);
                  }}
                  placeholder="e.g. seemol"
                  minLength={3}
                  maxLength={32}
                  pattern="[A-Za-z0-9_]*"
                  className={`mt-2 w-full rounded-xl border bg-surface px-4 py-3 text-sm outline-none focus:border-brand-500 ${
                    usernameError ? 'border-danger' : ''
                  }`}
                  autoComplete="username"
                  aria-invalid={Boolean(usernameError)}
                  aria-describedby={
                    usernameError ? 'username-error' : 'username-hint'
                  }
                />
                {usernameError ? (
                  <span
                    id="username-error"
                    className="mt-1.5 block text-xs text-danger"
                    role="alert"
                  >
                    {usernameError}
                  </span>
                ) : (
                  <span id="username-hint" className="mt-1.5 block text-xs text-muted">
                    Optional · 3–32 chars · letters, numbers, underscore
                  </span>
                )}
              </label>
              <label className="block">
                <span className="text-sm font-medium">Email</span>
                <input
                  value={user.email}
                  readOnly
                  className="mt-2 w-full rounded-xl border bg-surface px-4 py-3 text-sm text-muted outline-none"
                />
              </label>
              <FlairButton
                type="submit"
                variant="primary"
                disabled={
                  saving ||
                  Boolean(usernameError) ||
                  Boolean(firstNameError) ||
                  Boolean(lastNameError)
                }
              >
                {saving ? 'Saving…' : 'Save profile'}
              </FlairButton>
            </form>
          ) : null}

          {tab === 'profile' ? <ContactLinksForm /> : null}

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
                    accept={PROFILE_SOURCE.acceptAttr}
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

          <button
            type="button"
            onClick={() => void logout()}
            className="flex w-full items-center justify-center gap-2 rounded-2xl border bg-elev py-3.5 text-sm font-semibold text-danger active:scale-[0.99] lg:hidden"
          >
            <LogoutIcon />
            Log out
          </button>

          <Link
            href="/"
            className="inline-block text-sm text-muted hover:text-body"
          >
            ← Back home
          </Link>
        </div>
      </div>

      {/* Phone / tablet: app-style bottom tab bar */}
      <nav
        aria-label="Account sections"
        className="fixed inset-x-0 bottom-0 z-40 border-t bg-elev/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden"
      >
        <div className="mx-auto grid max-w-lg grid-cols-4">
          {TABS.map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  goTab(item.id);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                aria-current={active ? 'page' : undefined}
                className={`relative flex flex-col items-center gap-1 pt-3 pb-2 text-[11px] font-medium transition-colors ${
                  active ? 'text-brand-ink' : 'text-muted'
                }`}
              >
                {active ? (
                  <span
                    aria-hidden
                    className="absolute top-0 h-0.5 w-9 rounded-b-full bg-brand-500"
                  />
                ) : null}
                <TabIcon id={item.id} />
                {item.label}
              </button>
            );
          })}
        </div>
      </nav>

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
