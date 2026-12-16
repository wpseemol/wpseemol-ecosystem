"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { BrandAdSlot } from "@/components/BrandAdSlot";
import { FlairButton } from "@/components/FlairButton";
import { GuestModePage } from "@/components/GuestModePage";
import { apiFetch, displayName, type AuthUser } from "@/lib/auth";
import type { GameDto } from "@/lib/ttt";

type FriendRow = {
  id: string;
  status: string;
  direction: string;
  user: AuthUser;
};

type PlayRow = {
  id: string;
  direction: string;
  from: AuthUser;
  to: AuthUser;
  gameId: string | null;
};

export default function OnlinePlayPage() {
  const { user, loading } = useAuth();
  const [friends, setFriends] = useState<FriendRow[]>([]);
  const [requests, setRequests] = useState<PlayRow[]>([]);
  const [games, setGames] = useState<GameDto[]>([]);
  const [inviteEmail, setInviteEmail] = useState("");
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const [f, p, g] = await Promise.all([
      apiFetch<{ friends: FriendRow[] }>("/v1/tictactoe/friends"),
      apiFetch<{ requests: PlayRow[] }>("/v1/tictactoe/play-requests"),
      apiFetch<{ games: GameDto[] }>("/v1/tictactoe/games"),
    ]);
    setFriends(f.friends.filter((x) => x.status === "accepted"));
    setRequests(p.requests);
    setGames(
      g.games.filter((x) => x.status === "active" || x.status === "waiting"),
    );
  }, []);

  useEffect(() => {
    if (!user) return;
    void refresh().catch((e) =>
      setError(e instanceof Error ? e.message : "Failed to load"),
    );
  }, [user, refresh]);

  async function challenge(userId: string) {
    setBusyId(userId);
    setError("");
    setMsg("");
    try {
      await apiFetch("/v1/tictactoe/play-requests", {
        method: "POST",
        body: JSON.stringify({ userId }),
      });
      setMsg("Play request sent.");
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusyId(null);
    }
  }

  async function acceptPlay(id: string) {
    setBusyId(id);
    setError("");
    try {
      const data = await apiFetch<{ game: GameDto }>(
        `/v1/tictactoe/play-requests/${id}/accept`,
        { method: "POST" },
      );
      window.location.href = `/game/${data.game.id}`;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Accept failed");
      setBusyId(null);
    }
  }

  async function sendEmailInvite(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setMsg("");
    try {
      const data = await apiFetch<{
        invite: { inviteUrl?: string; gameId: string };
      }>("/v1/tictactoe/invites", {
        method: "POST",
        body: JSON.stringify({ email: inviteEmail }),
      });
      setMsg(
        data.invite.inviteUrl
          ? `Invite created (dev link): ${data.invite.inviteUrl}`
          : "Invite email sent.",
      );
      setInviteEmail("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invite failed");
    }
  }

  if (loading) {
    return (
      <p className="shell py-16 font-mono text-sm text-muted">Loading…</p>
    );
  }

  if (!user) {
    return <GuestModePage mode="online" />;
  }

  const incoming = requests.filter((r) => r.direction === "incoming");

  return (
    <div className="shell py-8 sm:py-12">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-6">
        <div>
          <p className="font-mono text-2xs uppercase tracking-[0.18em] text-muted">
            /play/online
          </p>
          <h1 className="mt-2 font-display text-3xl font-bold tracking-tight sm:text-4xl">
            Play online
          </h1>
          <p className="mt-2 max-w-xl text-sm text-muted">
            Challenge friends, accept play requests, or email-invite someone new.{" "}
            <Link href="/friends" className="text-brand-ink underline">
              Manage friends
            </Link>
          </p>
        </div>
        <dl className="grid grid-cols-3 gap-2 text-center text-xs sm:gap-3">
          <div className="min-w-[4.5rem] rounded-xl border border-line bg-elev px-3 py-2">
            <dt className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
              Friends
            </dt>
            <dd className="mt-0.5 font-display text-lg font-semibold">
              {friends.length}
            </dd>
          </div>
          <div className="min-w-[4.5rem] rounded-xl border border-line bg-elev px-3 py-2">
            <dt className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
              Incoming
            </dt>
            <dd className="mt-0.5 font-display text-lg font-semibold">
              {incoming.length}
            </dd>
          </div>
          <div className="min-w-[4.5rem] rounded-xl border border-line bg-elev px-3 py-2">
            <dt className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
              Active
            </dt>
            <dd className="mt-0.5 font-display text-lg font-semibold">
              {games.length}
            </dd>
          </div>
        </dl>
      </header>

      {msg ? (
        <p
          role="status"
          className="mt-5 rounded-xl border border-signal/30 bg-signal/10 px-4 py-2.5 text-sm text-signal"
        >
          {msg}
        </p>
      ) : null}
      {error ? (
        <p
          role="alert"
          className="mt-5 rounded-xl border border-danger/40 bg-[color-mix(in_srgb,var(--danger)_10%,transparent)] px-4 py-2.5 text-sm text-danger"
        >
          {error}
        </p>
      ) : null}

      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(14rem,17rem)] lg:items-start">
        <div className="min-w-0 space-y-8">
          <section
            aria-labelledby="online-incoming"
            className="rounded-card border border-line bg-elev p-5 sm:p-6"
          >
            <p className="font-mono text-2xs uppercase tracking-[0.14em] text-muted">
              Inbox
            </p>
            <h2
              id="online-incoming"
              className="mt-1 font-display text-xl font-semibold tracking-tight"
            >
              Incoming challenges
            </h2>
            <ul className="mt-4 space-y-2">
              {incoming.length === 0 ? (
                <li className="rounded-xl border border-dashed border-line px-4 py-3 text-sm text-muted">
                  None right now — challenge a friend below.
                </li>
              ) : (
                incoming.map((r) => (
                  <li
                    key={r.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-surface px-4 py-3"
                  >
                    <span className="font-medium">{displayName(r.from)}</span>
                    <FlairButton
                      variant="primary"
                      className="px-3! py-1! text-xs!"
                      disabled={busyId === r.id}
                      onClick={() => void acceptPlay(r.id)}
                    >
                      {busyId === r.id ? "…" : "Accept"}
                    </FlairButton>
                  </li>
                ))
              )}
            </ul>
          </section>

          <section aria-labelledby="online-friends">
            <h2
              id="online-friends"
              className="font-display text-xl font-semibold tracking-tight"
            >
              Challenge a friend
            </h2>
            <p className="mt-1 text-sm text-muted">
              Accepted friends only.{" "}
              <Link href="/friends" className="text-brand-ink underline">
                Add more
              </Link>
            </p>
            <ul className="mt-3 divide-y divide-line overflow-hidden rounded-card border border-line">
              {friends.length === 0 ? (
                <li className="px-4 py-4 text-sm text-muted">
                  No friends yet — search on the friends page first.
                </li>
              ) : (
                friends.map((f) => (
                  <li
                    key={f.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                  >
                    <span>{displayName(f.user)}</span>
                    <FlairButton
                      variant="ghost"
                      className="px-3! py-1! text-xs!"
                      disabled={busyId === f.user.id}
                      onClick={() => void challenge(f.user.id)}
                    >
                      {busyId === f.user.id ? "…" : "Challenge"}
                    </FlairButton>
                  </li>
                ))
              )}
            </ul>
          </section>

          <section
            aria-labelledby="online-invite"
            className="rounded-card border border-line bg-elev p-5 sm:p-6"
          >
            <h2
              id="online-invite"
              className="font-display text-xl font-semibold tracking-tight"
            >
              Invite by email
            </h2>
            <p className="mt-1 text-sm text-muted">
              For people who are not users yet — they sign in with Google to
              accept.
            </p>
            <form
              onSubmit={(e) => void sendEmailInvite(e)}
              className="mt-4 flex flex-col gap-2 sm:flex-row"
            >
              <input
                type="email"
                required
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="friend@gmail.com"
                className="flex-1 rounded-full border border-line bg-surface px-4 py-2.5 text-sm text-body outline-none focus:border-brand-400"
              />
              <FlairButton type="submit" variant="primary" className="px-4! py-2!">
                Send invite
              </FlairButton>
            </form>
          </section>

          <section aria-labelledby="online-active">
            <h2
              id="online-active"
              className="font-display text-xl font-semibold tracking-tight"
            >
              Active games
            </h2>
            <ul className="mt-3 divide-y divide-line overflow-hidden rounded-card border border-line">
              {games.length === 0 ? (
                <li className="px-4 py-4 text-sm text-muted">No active games.</li>
              ) : (
                games.map((g) => (
                  <li key={g.id}>
                    <Link
                      href={`/game/${g.id}`}
                      className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm transition-colors hover:bg-surface"
                    >
                      <span className="font-mono text-xs uppercase tracking-[0.1em] text-brand-ink">
                        {g.mode} · {g.status}
                      </span>
                      <span className="text-muted">Turn {g.turn}</span>
                    </Link>
                  </li>
                ))
              )}
            </ul>
          </section>
        </div>

        <aside className="flex flex-col gap-4 lg:sticky lg:top-24">
          <BrandAdSlot
            format="box"
            allowEmpty={false}
            className="!max-w-none shadow-lg"
          />
          <BrandAdSlot
            format="sky"
            allowEmpty={false}
            className="!max-w-none shadow-lg"
          />
        </aside>
      </div>
    </div>
  );
}
