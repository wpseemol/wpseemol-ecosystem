"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { FlairButton } from "@/components/FlairButton";
import { apiFetch, displayName, googleLoginUrl, type AuthUser } from "@/lib/auth";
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

  const refresh = useCallback(async () => {
    const [f, p, g] = await Promise.all([
      apiFetch<{ friends: FriendRow[] }>("/v1/tictactoe/friends"),
      apiFetch<{ requests: PlayRow[] }>("/v1/tictactoe/play-requests"),
      apiFetch<{ games: GameDto[] }>("/v1/tictactoe/games"),
    ]);
    setFriends(f.friends.filter((x) => x.status === "accepted"));
    setRequests(p.requests);
    setGames(g.games.filter((x) => x.status === "active" || x.status === "waiting"));
  }, []);

  useEffect(() => {
    if (!user) return;
    void refresh().catch((e) =>
      setError(e instanceof Error ? e.message : "Failed to load"),
    );
  }, [user, refresh]);

  async function challenge(userId: string) {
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
    }
  }

  async function acceptPlay(id: string) {
    const data = await apiFetch<{ game: GameDto }>(
      `/v1/tictactoe/play-requests/${id}/accept`,
      { method: "POST" },
    );
    window.location.href = `/game/${data.game.id}`;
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
    return <p className="p-8 font-mono text-sm text-muted">Loading…</p>;
  }

  if (!user) {
    return (
      <div className="shell py-16 text-center">
        <h1 className="font-display text-3xl font-bold">Play online</h1>
        <p className="mt-3 text-muted">Sign in to challenge friends.</p>
        <FlairButton
          href={googleLoginUrl("tictactoe")}
          variant="primary"
          className="mt-8"
        >
          Sign in with Google
        </FlairButton>
      </div>
    );
  }

  return (
    <div className="shell py-12">
      <div className="mx-auto max-w-2xl">
      <p className="font-mono text-2xs uppercase tracking-[0.18em] text-muted">
        mode / online
      </p>
      <h1 className="mt-2 font-display text-4xl font-bold">Person vs person</h1>
      <p className="mt-2 text-sm text-muted">
        Challenge friends or email-invite someone new.{" "}
        <Link href="/friends" className="text-brand-ink underline">
          Manage friends
        </Link>
      </p>

      {msg ? <p className="mt-4 text-sm text-signal">{msg}</p> : null}
      {error ? <p className="mt-4 text-sm text-danger">{error}</p> : null}

      <section className="mt-10">
        <h2 className="font-display text-xl font-semibold">Incoming challenges</h2>
        <ul className="mt-3 space-y-2">
          {requests.filter((r) => r.direction === "incoming").length === 0 ? (
            <li className="text-sm text-muted">None right now.</li>
          ) : (
            requests
              .filter((r) => r.direction === "incoming")
              .map((r) => (
                <li
                  key={r.id}
                  className="flex items-center justify-between gap-3 rounded-card border border-line bg-elev px-4 py-3"
                >
                  <span>{displayName(r.from)}</span>
                  <FlairButton
                    variant="primary"
                    className="px-3! py-1! text-xs!"
                    onClick={() => void acceptPlay(r.id)}
                  >
                    Accept
                  </FlairButton>
                </li>
              ))
          )}
        </ul>
      </section>

      <section className="mt-10">
        <h2 className="font-display text-xl font-semibold">Friends</h2>
        <ul className="mt-3 space-y-2">
          {friends.length === 0 ? (
            <li className="text-sm text-muted">Add friends first.</li>
          ) : (
            friends.map((f) => (
              <li
                key={f.id}
                className="flex items-center justify-between gap-3 rounded-card border border-line bg-elev px-4 py-3"
              >
                <span>{displayName(f.user)}</span>
                <FlairButton
                  variant="ghost"
                  className="px-3! py-1! text-xs!"
                  onClick={() => void challenge(f.user.id)}
                >
                  Challenge
                </FlairButton>
              </li>
            ))
          )}
        </ul>
      </section>

      <section className="mt-10">
        <h2 className="font-display text-xl font-semibold">Invite by email</h2>
        <p className="mt-1 text-sm text-muted">
          For people who are not users yet — they sign in with Google to accept.
        </p>
        <form onSubmit={(e) => void sendEmailInvite(e)} className="mt-4 flex gap-2">
          <input
            type="email"
            required
            value={inviteEmail}
            onChange={(e) => setInviteEmail(e.target.value)}
            placeholder="friend@gmail.com"
            className="flex-1 rounded-full border border-line bg-elev px-4 py-2 text-sm text-body outline-none focus:border-brand-400"
          />
          <FlairButton type="submit" variant="primary" className="px-4! py-2!">
            Send
          </FlairButton>
        </form>
      </section>

      <section className="mt-10">
        <h2 className="font-display text-xl font-semibold">Active games</h2>
        <ul className="mt-3 space-y-2">
          {games.length === 0 ? (
            <li className="text-sm text-muted">No active games.</li>
          ) : (
            games.map((g) => (
              <li key={g.id}>
                <Link
                  href={`/game/${g.id}`}
                  className="block rounded-card border border-line bg-elev px-4 py-3 text-sm transition-colors hover:border-brand-400"
                >
                  {g.mode} · {g.status} · turn {g.turn}
                </Link>
              </li>
            ))
          )}
        </ul>
      </section>
      </div>
    </div>
  );
}
