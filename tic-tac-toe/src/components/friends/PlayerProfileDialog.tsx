"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { MutualAvatars, PlayerPhoto } from "@/components/friends/PeopleYouMayKnow";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { apiFetch, displayName } from "@/lib/auth";
import { formatBirthDate, mutualLabel, type PlayerProfile } from "@/lib/friends";

function Detail({ label, value, hiddenText }: { label: string; value: string | null; hiddenText: string }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-line py-3 last:border-0">
      <dt className="font-mono text-2xs uppercase tracking-widest text-muted">{label}</dt>
      <dd className={value ? "text-right text-sm font-medium text-body break-all" : "text-right text-sm text-body/60"}>
        {value ?? hiddenText}
      </dd>
    </div>
  );
}

export function PlayerProfileDialog({
  userId,
  onClose,
  onChanged,
}: {
  userId: string | null;
  onClose: () => void;
  onChanged?: () => void;
}) {
  const [loaded, setLoaded] = useState<{ forId: string; data: PlayerProfile | null; error: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const data = userId && loaded?.forId === userId ? loaded.data : null;
  const error = userId && loaded?.forId === userId ? loaded.error : "";

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    apiFetch<PlayerProfile>(`/v1/tictactoe/users/${encodeURIComponent(userId)}`)
      .then((d) => !cancelled && setLoaded({ forId: userId, data: d, error: "" }))
      .catch((e) => !cancelled && setLoaded({ forId: userId, data: null, error: e instanceof Error ? e.message : "Could not load profile" }));
    return () => {
      cancelled = true;
    };
  }, [userId]);

  async function act(run: () => Promise<unknown>) {
    if (!userId) return;
    setBusy(true);
    setLoaded((prev) => (prev && prev.forId === userId ? { ...prev, error: "" } : prev));
    try {
      await run();
      const fresh = await apiFetch<PlayerProfile>(`/v1/tictactoe/users/${encodeURIComponent(userId)}`);
      setLoaded({ forId: userId, data: fresh, error: "" });
      onChanged?.();
    } catch (e) {
      setLoaded((prev) => ({
        forId: userId,
        data: prev?.forId === userId ? prev.data : null,
        error: e instanceof Error ? e.message : "Something went wrong",
      }));
    } finally {
      setBusy(false);
    }
  }

  const link = data?.friendship ?? null;
  const p = data?.profile;
  const name = p ? displayName(p) : "Player";

  let action: React.ReactNode = null;
  const btn = "h-10 rounded-xl px-4 text-sm font-semibold transition-colors disabled:opacity-60";
  if (data && !data.isMe) {
    if (!link || link.status === "declined") {
      action = (
        <button
          type="button"
          disabled={busy}
          className={`${btn} bg-brand-500 text-white hover:bg-brand-600`}
          onClick={() => act(() => apiFetch("/v1/tictactoe/friends", { method: "POST", body: JSON.stringify({ userId }) }))}
        >
          Add friend
        </button>
      );
    } else if (link.status === "pending" && link.direction === "incoming") {
      action = (
        <>
          <button
            type="button"
            disabled={busy}
            className={`${btn} border border-line bg-transparent text-body hover:bg-surface`}
            onClick={() => act(() => apiFetch(`/v1/tictactoe/friends/${encodeURIComponent(link.id)}/decline`, { method: "POST" }))}
          >
            Decline
          </button>
          <button
            type="button"
            disabled={busy}
            className={`${btn} bg-brand-500 text-white hover:bg-brand-600`}
            onClick={() => act(() => apiFetch(`/v1/tictactoe/friends/${encodeURIComponent(link.id)}/accept`, { method: "POST" }))}
          >
            Accept request
          </button>
        </>
      );
    } else if (link.status === "pending") {
      action = (
        <button
          type="button"
          disabled={busy}
          className={`${btn} border border-line bg-surface text-body hover:border-danger/50 hover:text-danger`}
          onClick={() => act(() => apiFetch(`/v1/tictactoe/friends/${encodeURIComponent(link.id)}`, { method: "DELETE" }))}
        >
          Cancel request
        </button>
      );
    } else if (link.status === "accepted") {
      action = (
        <Link href="/play/online" className={`${btn} inline-flex items-center bg-brand-500 text-white hover:bg-brand-600`}>
          Challenge
        </Link>
      );
    }
  }

  return (
    <Dialog open={Boolean(userId)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent size="md">
        <DialogHeader>
          <DialogTitle>{name}</DialogTitle>
          <DialogDescription>
            {data?.isMe ? "This is how other players see you." : "Player profile on the tic-tac-toe arena."}
          </DialogDescription>
        </DialogHeader>
        <DialogBody>
          {error ? <p className="mb-3 text-sm text-danger">{error}</p> : null}
          {!data || !p ? (
            <div className="flex items-center gap-4" aria-hidden>
              <div className="size-24 animate-pulse rounded-2xl bg-surface" />
              <div className="flex-1 space-y-2">
                <div className="h-5 w-1/2 animate-pulse rounded bg-surface" />
                <div className="h-4 w-1/3 animate-pulse rounded bg-surface" />
              </div>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-4">
                <div className="group size-24 shrink-0 overflow-hidden rounded-2xl border border-line sm:size-28">
                  <PlayerPhoto user={p} />
                </div>
                <div className="min-w-0">
                  <p className="truncate font-display text-xl font-bold text-body">{name}</p>
                  {p.username ? <p className="truncate font-mono text-xs text-muted">@{p.username}</p> : null}
                  <p className="mt-2 text-sm text-body">
                    <strong className="font-semibold">{data.friendCount}</strong>{" "}
                    <span className="text-muted">friend{data.friendCount === 1 ? "" : "s"}</span>
                  </p>
                  {!data.isMe ? (
                    <p className="mt-1 flex items-center gap-1.5 text-xs text-muted">
                      <MutualAvatars users={data.mutualPreview} size={18} />
                      {mutualLabel(data.mutualCount)}
                    </p>
                  ) : null}
                </div>
              </div>

              <dl className="mt-6 rounded-card border border-line bg-surface/50 px-4">
                <Detail label="Email" value={p.email} hiddenText="Hidden" />
                <Detail label="Phone" value={p.phone} hiddenText="Hidden" />
                <Detail label="Birthday" value={p.birthDate ? formatBirthDate(p.birthDate) : null} hiddenText="Hidden" />
                <Detail
                  label="Joined"
                  value={new Date(p.joinedAt).toLocaleDateString("en-GB", { month: "long", year: "numeric" })}
                  hiddenText="—"
                />
              </dl>
              {data.isMe ? (
                <p className="mt-3 text-xs text-body/70">
                  Choose what&apos;s public in <Link href="/account" className="font-semibold text-brand-ink">Account → Privacy</Link>.
                </p>
              ) : null}
            </>
          )}
        </DialogBody>
        <DialogFooter>
          <button
            type="button"
            onClick={onClose}
            className="h-10 rounded-xl border border-line bg-transparent px-4 text-sm font-semibold text-body transition-colors hover:bg-surface"
          >
            Close
          </button>
          {action}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
