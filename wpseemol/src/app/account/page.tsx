'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useState, type FormEvent } from 'react';
import { useAuth } from '@/components/AuthProvider';
import FlairButton from '@/components/FlairButton';
import { displayName, googleLoginUrl, updateProfile } from '@/lib/auth';

export default function AccountPage() {
  const { user, loading, logout, setUser, refresh } = useAuth();
  const [username, setUsername] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [status, setStatus] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!user) return;
    setUsername(user.username || '');
    setImageUrl(user.imageUrl || '');
  }, [user]);

  if (loading) {
    return (
      <section className="shell py-24 text-center text-muted">Loading account…</section>
    );
  }

  if (!user) {
    return (
      <section className="shell flex min-h-[60vh] flex-col items-center justify-center py-24">
        <h1 className="font-display text-3xl font-bold">Account</h1>
        <p className="mt-3 text-muted">Sign in with Google to manage your profile.</p>
        <a
          href={googleLoginUrl('wpseemol')}
          className="mt-8 rounded-full border bg-elev px-6 py-3 text-sm font-semibold"
        >
          Continue with Google
        </a>
      </section>
    );
  }

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatus(null);
    try {
      const next = await updateProfile({
        username: username.trim() || null,
        imageUrl: imageUrl.trim() || null,
      });
      setUser(next);
      setStatus('Saved.');
      await refresh();
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Could not save.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="shell max-w-xl py-24">
      <p className="font-mono text-2xs tracking-[0.2em] text-muted uppercase">
        /account
      </p>
      <h1 className="mt-3 font-display text-4xl font-bold tracking-tight">
        Your account
      </h1>
      <p className="mt-3 text-muted">
        Defaults come from Gmail. Add a username anytime; custom image replaces
        the Google photo until you clear it.
      </p>

      <div className="mt-10 flex items-center gap-4 rounded-2xl border bg-elev p-5">
        {user.image ? (
          <Image
            src={user.image}
            alt=""
            width={64}
            height={64}
            className="h-16 w-16 rounded-full object-cover"
            unoptimized
          />
        ) : (
          <div className="grid h-16 w-16 place-items-center rounded-full bg-surface font-semibold">
            {(displayName(user)[0] || '?').toUpperCase()}
          </div>
        )}
        <div className="min-w-0">
          <p className="truncate font-semibold">{displayName(user)}</p>
          <p className="truncate text-sm text-muted">{user.email}</p>
          <p className="mt-1 text-xs text-muted">
            Gmail name: {user.name || '—'}
          </p>
        </div>
      </div>

      <form onSubmit={onSubmit} className="mt-8 space-y-5">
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
          <span className="text-sm font-medium">Custom image URL</span>
          <input
            value={imageUrl}
            onChange={(e) => setImageUrl(e.target.value)}
            placeholder="Leave empty to keep Gmail photo"
            className="mt-2 w-full rounded-xl border bg-surface px-4 py-3 text-sm outline-none focus:border-brand-500"
            inputMode="url"
          />
          <span className="mt-1 block text-xs text-muted">
            First login uses your Gmail image. Paste a URL to override, or clear
            the field to restore Google.
          </span>
        </label>

        {status ? (
          <p className="text-sm text-muted" role="status">
            {status}
          </p>
        ) : null}

        <div className="flex flex-wrap gap-3">
          <FlairButton type="submit" variant="primary" disabled={saving}>
            {saving ? 'Saving…' : 'Save profile'}
          </FlairButton>
          <FlairButton
            type="button"
            variant="stroke"
            onClick={() => void logout()}
          >
            Log out
          </FlairButton>
        </div>
      </form>

      <Link href="/" className="mt-12 inline-block text-sm text-muted hover:text-body">
        ← Back home
      </Link>
    </section>
  );
}
