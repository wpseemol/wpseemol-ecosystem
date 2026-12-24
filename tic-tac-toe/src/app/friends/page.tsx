"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { InlineAd } from "@/components/InlineAd";
import { GuestModePage } from "@/components/GuestModePage";
import {
  friendshipBadge,
  UserTable,
} from "@/components/friends/UserTable";
import { NOTIFICATIONS_EVENT } from "@/components/NotificationBell";
import { InviteFriends } from "@/components/friends/InviteFriends";
import { PeopleYouMayKnow } from "@/components/friends/PeopleYouMayKnow";
import { PlayerProfileDialog } from "@/components/friends/PlayerProfileDialog";
import { apiFetch } from "@/lib/auth";
import type { FriendRow, SearchHit } from "@/lib/friends";

export default function FriendsPage() {
  const { user, loading } = useAuth();
  const [rows, setRows] = useState<FriendRow[]>([]);
  const [query, setQuery] = useState("");
  const [searchResult, setSearchResult] = useState<{
    forQuery: string;
    hits: SearchHit[];
  } | null>(null);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [profileId, setProfileId] = useState<string | null>(null);
  const [pymkKey, setPymkKey] = useState(0);

  const trimmedQuery = query.trim();
  const shortQuery = trimmedQuery.length < 2;
  const searched = !shortQuery && searchResult?.forQuery === trimmedQuery;
  const searching = !shortQuery && !searched;
  const hits = searched ? searchResult.hits : [];

  const refresh = useCallback(async () => {
    const data = await apiFetch<{ friends: FriendRow[] }>(
      "/v1/tictactoe/friends",
    );
    setRows(data.friends);
    window.dispatchEvent(new Event(NOTIFICATIONS_EVENT));
  }, []);

  useEffect(() => {
    const onFriends = () => void refresh().catch(() => {});
    window.addEventListener("ttt:friends", onFriends);
    return () => window.removeEventListener("ttt:friends", onFriends);
  }, [refresh]);

  useEffect(() => {
    if (!user) return;
    const initial = window.setTimeout(() => {
      void refresh().catch((e) =>
        setError(e instanceof Error ? e.message : "Failed to load friends"),
      );
    }, 0);
    return () => window.clearTimeout(initial);
  }, [user, refresh]);

  useEffect(() => {
    if (trimmedQuery.length < 2) return;

    let cancelled = false;
    const t = window.setTimeout(() => {
      void apiFetch<{ users: SearchHit[] }>(
        `/v1/tictactoe/users/search?q=${encodeURIComponent(trimmedQuery)}`,
      )
        .then((data) => {
          if (cancelled) return;
          setSearchResult({ forQuery: trimmedQuery, hits: data.users });
          setError("");
        })
        .catch((e) => {
          if (cancelled) return;
          setSearchResult({ forQuery: trimmedQuery, hits: [] });
          setError(e instanceof Error ? e.message : "Search failed");
        });
    }, 320);

    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, [trimmedQuery]);

  async function addByUserId(userId: string) {
    setBusyId(userId);
    setError("");
    setMsg("");
    try {
      const data = await apiFetch<{
        already?: boolean;
        accepted?: boolean;
        cooldown?: boolean;
        friendship?: { id: string; status: string };
      }>(
        "/v1/tictactoe/friends",
        { method: "POST", body: JSON.stringify({ userId }) },
      );
      if (data.accepted) {
        setMsg("Friend request accepted.");
        setPymkKey((k) => k + 1);
      } else if (data.cooldown) {
        setMsg("Please wait a few days before sending another request.");
      } else if (data.already) {
        setMsg(
          data.friendship?.status === "accepted"
            ? "Already friends."
            : "Friend request already pending.",
        );
      } else {
        setMsg("Friend request sent.");
      }
      await refresh();
      setSearchResult((prev) =>
        prev
          ? {
              ...prev,
              hits: prev.hits.map((h) => {
                if (h.user.id !== userId) return h;
                if (data.accepted) {
                  return {
                    ...h,
                    friendship: {
                      id:
                        data.friendship?.id || h.friendship?.id || "accepted",
                      status: "accepted",
                      direction: "incoming",
                    },
                  };
                }
                if (data.cooldown) return h;
                return {
                  ...h,
                  friendship: {
                    id: data.friendship?.id || h.friendship?.id || "pending",
                    status: data.friendship?.status || "pending",
                    direction: "outgoing",
                  },
                };
              }),
            }
          : prev,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusyId(null);
    }
  }

  async function accept(id: string) {
    setBusyId(id);
    setError("");
    try {
      await apiFetch(`/v1/tictactoe/friends/${id}/accept`, { method: "POST" });
      setMsg("Friend request accepted.");
      await refresh();
      setPymkKey((k) => k + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusyId(null);
    }
  }

  async function decline(id: string) {
    setBusyId(id);
    setError("");
    try {
      await apiFetch(`/v1/tictactoe/friends/${id}/decline`, { method: "POST" });
      setMsg("Request declined.");
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusyId(null);
    }
  }

  async function removeLink(id: string, done: string) {
    setBusyId(id);
    setError("");
    try {
      await apiFetch(`/v1/tictactoe/friends/${encodeURIComponent(id)}`, { method: "DELETE" });
      setMsg(done);
      await refresh();
      setPymkKey((k) => k + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusyId(null);
    }
  }

  const incoming = useMemo(
    () =>
      rows.filter((r) => r.status === "pending" && r.direction === "incoming"),
    [rows],
  );
  const outgoing = useMemo(
    () =>
      rows.filter((r) => r.status === "pending" && r.direction === "outgoing"),
    [rows],
  );
  const accepted = useMemo(
    () => rows.filter((r) => r.status === "accepted"),
    [rows],
  );

  if (loading) {
    return (
      <p className="shell py-16 font-mono text-sm text-muted">Loading…</p>
    );
  }

  if (!user) {
    return <GuestModePage mode="friends" />;
  }

  return (
    <div className="shell py-8 sm:py-12">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-6">
        <div>
          <p className="font-mono text-2xs uppercase tracking-[0.18em] text-muted">
            /friends
          </p>
          <h1 className="mt-2 font-display text-3xl font-bold tracking-tight sm:text-4xl">
            Friends
          </h1>
          <p className="mt-2 max-w-xl text-sm text-muted">
            Search by name, username, or email. Send requests, accept invites,
            then challenge friends online.
          </p>
        </div>
        <dl className="grid grid-cols-3 gap-2 text-center text-xs sm:gap-3">
          <div className="min-w-18 rounded-xl border border-line bg-elev px-3 py-2">
            <dt className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
              Friends
            </dt>
            <dd className="mt-0.5 font-display text-lg font-semibold">
              {accepted.length}
            </dd>
          </div>
          <div className="min-w-18 rounded-xl border border-line bg-elev px-3 py-2">
            <dt className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
              Incoming
            </dt>
            <dd className="mt-0.5 font-display text-lg font-semibold">
              {incoming.length}
            </dd>
          </div>
          <div className="min-w-18 rounded-xl border border-line bg-elev px-3 py-2">
            <dt className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
              Pending
            </dt>
            <dd className="mt-0.5 font-display text-lg font-semibold">
              {outgoing.length}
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

      <InviteFriends className="mt-6" />

      <div className="mt-8">
      <div className="min-w-0 space-y-10">
      <section>
        <label className="block">
          <span className="font-mono text-2xs uppercase tracking-[0.14em] text-muted">
            Find players
          </span>
          <div className="relative mt-2">
            <span
              className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted"
              aria-hidden
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none">
                <circle
                  cx="11"
                  cy="11"
                  r="6.5"
                  stroke="currentColor"
                  strokeWidth="1.75"
                />
                <path
                  d="M16.5 16.5L21 21"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                />
              </svg>
            </span>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name, username, or exact email…"
              maxLength={100}
              autoComplete="off"
              className="w-full rounded-xl border border-line bg-elev py-3 pr-4 pl-10 text-base text-body outline-none focus:border-brand-400 sm:text-sm"
            />
          </div>
        </label>
        <p className="mt-2 text-xs text-muted">
          {searching
            ? "Searching…"
            : searched
              ? `${hits.length} result${hits.length === 1 ? "" : "s"}`
              : "Type at least 2 characters."}
        </p>

        {searched ? (
          <div className="mt-4">
            <UserTable
              caption="Search results"
              empty="No players match that query."
              rows={hits.map((h) => {
                const link = h.friendship;
                const badge = friendshipBadge(link);
                const actions = [];
                if (!link || (link.status === "declined" && link.direction === "incoming")) {
                  actions.push({
                    label: busyId === h.user.id ? "…" : "Add friend",
                    variant: "primary" as const,
                    disabled: busyId === h.user.id,
                    onClick: () => void addByUserId(h.user.id),
                  });
                } else if (
                  link.status === "pending" &&
                  link.direction === "incoming"
                ) {
                  actions.push({
                    label: "Accept",
                    variant: "primary" as const,
                    disabled: busyId === link.id,
                    onClick: () => void accept(link.id),
                  });
                  actions.push({
                    label: "Decline",
                    variant: "ghost" as const,
                    disabled: busyId === link.id,
                    onClick: () => void decline(link.id),
                  });
                } else if (link.status === "accepted") {
                  actions.push({
                    label: "Challenge",
                    variant: "ghost" as const,
                    href: "/play/online",
                  });
                }
                return {
                  key: h.user.id,
                  user: h.user,
                  badge,
                  actions,
                  onOpen: () => setProfileId(h.user.id),
                };
              })}
            />
          </div>
        ) : null}
      </section>

      <InlineAd pool={["banner", "responsive"]} />

      <section>
        <h2 className="font-display text-xl font-semibold tracking-tight">
          Incoming requests
        </h2>
        <p className="mt-1 text-sm text-muted">
          People who want to connect with you.
        </p>
        <div className="mt-4">
          <UserTable
            empty="No incoming requests."
            rows={incoming.map((r) => ({
              key: r.id,
              user: r.user,
              badge: "Incoming",
              onOpen: () => setProfileId(r.user.id),
              actions: [
                {
                  label: busyId === r.id ? "…" : "Accept",
                  variant: "primary" as const,
                  disabled: busyId === r.id,
                  onClick: () => void accept(r.id),
                },
                {
                  label: "Decline",
                  variant: "ghost" as const,
                  disabled: busyId === r.id,
                  onClick: () => void decline(r.id),
                },
              ],
            }))}
          />
        </div>
      </section>

      <PeopleYouMayKnow
        refreshKey={pymkKey}
        onOpenProfile={setProfileId}
        onChanged={() => void refresh().catch(() => {})}
      />

      <section>
        <h2 className="font-display text-xl font-semibold tracking-tight">
          Your friends
        </h2>
        <p className="mt-1 text-sm text-muted">
          Accepted connections — ready to play online.
        </p>
        <div className="mt-4">
          <UserTable
            empty="No friends yet. Search above to send a request."
            rows={accepted.map((r) => ({
              key: r.id,
              user: r.user,
              badge: "Friends",
              onOpen: () => setProfileId(r.user.id),
              actions: [
                {
                  label: "Challenge",
                  variant: "primary" as const,
                  href: "/play/online",
                },
                {
                  label: busyId === r.id ? "…" : "Unfriend",
                  variant: "ghost" as const,
                  disabled: busyId === r.id,
                  onClick: () => void removeLink(r.id, "Removed from friends."),
                },
              ],
            }))}
          />
        </div>
      </section>

      {outgoing.length > 0 ? (
        <section>
          <h2 className="font-display text-xl font-semibold tracking-tight">
            Sent requests
          </h2>
          <p className="mt-1 text-sm text-muted">Waiting for them to accept.</p>
          <div className="mt-4">
            <UserTable
              empty="None."
              rows={outgoing.map((r) => ({
                key: r.id,
                user: r.user,
                badge: "Pending",
                onOpen: () => setProfileId(r.user.id),
                actions: [
                  {
                    label: busyId === r.id ? "…" : "Cancel",
                    variant: "ghost" as const,
                    disabled: busyId === r.id,
                    onClick: () => void removeLink(r.id, "Request cancelled."),
                  },
                ],
              }))}
            />
          </div>
        </section>
      ) : null}
      </div>
      </div>
      <PlayerProfileDialog
        userId={profileId}
        onClose={() => setProfileId(null)}
        onChanged={() => {
          void refresh().catch(() => {});
          setPymkKey((k) => k + 1);
        }}
      />
    </div>
  );
}
