'use client';

import Link from 'next/link';
import { useEffect, useState, type FormEvent } from 'react';
import { useAuth } from '@/components/AuthProvider';
import FlairButton from '@/components/FlairButton';
import ImageSaveForWebModal from '@/components/ImageSaveForWebModal';
import UserAvatar from '@/components/UserAvatar';
import {
  displayName,
  googleLoginUrl,
  updateProfile,
  uploadAvatar,
} from '@/lib/auth';

export default function AccountPage() {
  const { user, loading, logout, setUser, refresh } = useAuth();
  const [username, setUsername] = useState('');
  const [status, setStatus] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [pendingFile, setPendingFile] = useState<File | null>(null);

  useEffect(() => {
    if (!user) return;
    setUsername(user.username || '');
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
        <FlairButton href={googleLoginUrl('wpseemol')} variant="ghost" className="mt-8">
          Continue with Google
        </FlairButton>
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
    <section className="shell max-w-xl py-24">
      <p className="font-mono text-2xs tracking-[0.2em] text-muted uppercase">
        /account
      </p>
      <h1 className="mt-3 font-display text-4xl font-bold tracking-tight">
        Your account
      </h1>
      <p className="mt-3 text-muted">
        Defaults come from Gmail. Add a username anytime; upload a photo to
        replace the Google image (local disk in dev, Cloudflare R2 in prod).
      </p>

      <div className="mt-10 flex items-center gap-4 rounded-2xl border bg-elev p-5">
        <UserAvatar src={user.image} name={displayName(user)} size={64} />
        <div className="min-w-0">
          <p className="truncate font-semibold">{displayName(user)}</p>
          <p className="truncate text-sm text-muted">{user.email}</p>
          <p className="mt-1 text-xs text-muted">
            Gmail name: {user.name || '—'} · role: {user.role}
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

        <div>
          <span className="text-sm font-medium">Profile photo</span>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <label className="inline-flex cursor-pointer">
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                className="sr-only"
                disabled={uploading}
                onChange={(e) => {
                  onPickImage(e.target.files?.[0] ?? null);
                  e.target.value = '';
                }}
              />
              <span className="button button--ghost px-4! py-2! text-sm">
                <span className="button__label">
                  {uploading ? 'Uploading…' : 'Upload image'}
                </span>
              </span>
            </label>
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
          <span className="mt-1 block text-xs text-muted">
            Pick a photo, then crop / resize / set quality before upload (max
            2&nbsp;MB). First login uses your Gmail photo until you upload one.
          </span>
        </div>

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
