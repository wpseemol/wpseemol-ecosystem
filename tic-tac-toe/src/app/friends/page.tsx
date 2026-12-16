"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { FlairButton } from "@/components/FlairButton";
import { apiFetch, displayName, googleLoginUrl, type AuthUser } from "@/lib/auth";

type FriendRow = {
  id: string;
  status: string;
  direction: string;
  user: AuthUser;
};

export default function FriendsPage() {
  const { user, loading } = useAuth();
  const [rows, setRows] = useState<FriendRow[]>([]);
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");

  const refresh = useCallback(async () => {
    const data = await apiFetch<{ friends: FriendRow[] }>("/v1/tictactoe/friends");
    setRows(data.friends);
  }, []);

  useEffect(() => {
    if (!user) return;
    void refresh().catch((e) =>
      setError(e instanceof Error ? e.message : "Failed"),
    );
  }, [user, refresh]);

  async function addFriend(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setMsg("");
    try {
      await apiFetch("/v1/tictactoe/friends", {
        method: "POST",
        body: JSON.stringify({ email }),
      });
      setMsg("Friend request sent.");
      setEmail("");
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
    }
  }

  async function accept(id: string) {
    await apiFetch(`/v1/tictactoe/friends/${id}/accept`, { method: "POST" });
    await refresh();
  }

  async function decline(id: string) {
    await apiFetch(`/v1/tictactoe/friends/${id}/decline`, { method: "POST" });
    await refresh();
  }

  if (loading) {
    return <p className="p-8 font-mono text-sm text-muted">Loading…</p>;
  }

  if (!user) {
    return (
      <div className="shell py-16 text-center">
        <h1 className="font-display text-3xl font-bold">Friends</h1>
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

  const incoming = rows.filter(
    (r) => r.status === "pending" && r.direction === "incoming",
  );
  const accepted = rows.filter((r) => r.status === "accepted");

  return (
    <div className="shell py-12">
      <div className="mx-auto max-w-xl">
      <h1 className="font-display text-4xl font-bold">Friends</h1>
      {msg ? <p className="mt-3 text-sm text-signal">{msg}</p> : null}
      {error ? <p className="mt-3 text-sm text-danger">{error}</p> : null}

      <form onSubmit={(e) => void addFriend(e)} className="mt-8 flex gap-2">
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="friend@gmail.com"
          className="flex-1 rounded-full border border-line bg-elev px-4 py-2 text-sm text-body outline-none focus:border-brand-400"
        />
        <FlairButton type="submit" variant="primary" className="px-4! py-2!">
          Add
        </FlairButton>
      </form>

      <section className="mt-10">
        <h2 className="font-display text-xl font-semibold">Requests</h2>
        <ul className="mt-3 space-y-2">
          {incoming.length === 0 ? (
            <li className="text-sm text-muted">No pending requests.</li>
          ) : (
            incoming.map((r) => (
              <li
                key={r.id}
                className="flex items-center justify-between gap-2 rounded-card border border-line bg-elev px-4 py-3"
              >
                <span>{displayName(r.user)}</span>
                <span className="flex gap-2">
                  <FlairButton
                    variant="primary"
                    className="px-3! py-1! text-xs!"
                    onClick={() => void accept(r.id)}
                  >
                    Accept
                  </FlairButton>
                  <FlairButton
                    variant="ghost"
                    className="px-3! py-1! text-xs!"
                    onClick={() => void decline(r.id)}
                  >
                    Decline
                  </FlairButton>
                </span>
              </li>
            ))
          )}
        </ul>
      </section>

      <section className="mt-10">
        <h2 className="font-display text-xl font-semibold">Your friends</h2>
        <ul className="mt-3 space-y-2">
          {accepted.length === 0 ? (
            <li className="text-sm text-muted">None yet.</li>
          ) : (
            accepted.map((r) => (
              <li
                key={r.id}
                className="rounded-card border border-line bg-elev px-4 py-3 text-sm"
              >
                {displayName(r.user)}
              </li>
            ))
          )}
        </ul>
      </section>
      </div>
    </div>
  );
}
