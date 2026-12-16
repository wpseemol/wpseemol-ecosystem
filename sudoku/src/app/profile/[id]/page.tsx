"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { fetchProfile, patchMe } from "@/lib/api-client";

type Profile = Awaited<ReturnType<typeof fetchProfile>>;

function formatTime(sec: number) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}m ${s}s`;
}

export default function ProfilePage() {
  const params = useParams();
  const id = String(params.id ?? "");
  const [data, setData] = useState<Profile | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [isMe, setIsMe] = useState(false);

  useEffect(() => {
    if (!id) return;
    void (async () => {
      try {
        const [profile, me] = await Promise.all([
          fetchProfile(id),
          fetchProfile().catch(() => null),
        ]);
        setData(profile);
        setName(profile.user.displayName);
        setUsername(profile.user.username ?? "");
        setIsMe(me?.user.id === profile.user.id);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Failed to load");
      }
    })();
  }, [id]);

  const save = async () => {
    try {
      const updated = (await patchMe({
        displayName: name,
        username: username || null,
      })) as Profile;
      setData(updated);
      setEditing(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Save failed");
    }
  };

  if (error && !data) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-16 text-center">
        <p className="text-danger">{error}</p>
        <Link href="/" className="mt-4 inline-block text-brand-ink">
          ← Back to Sudoku
        </Link>
      </main>
    );
  }

  if (!data) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-16">
        <div className="h-40 animate-pulse rounded-2xl bg-surface" />
      </main>
    );
  }

  const { user, stats, firstSolvedPatterns, recentGames } = data;

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-4 py-8 sm:px-6">
      <div className="flex items-center justify-between">
        <Link href="/" className="font-mono text-sm text-brand-ink">
          ← Sudoku
        </Link>
      </div>

      <section className="rounded-2xl border border-line bg-elev p-6">
        <div className="flex flex-wrap items-start gap-4">
          <div className="grid h-20 w-20 place-items-center rounded-2xl bg-brand font-display text-2xl font-bold text-white">
            {user.displayName.slice(0, 2).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            {editing ? (
              <div className="space-y-2">
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm"
                  placeholder="Display name"
                />
                <input
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm"
                  placeholder="username"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => void save()}
                    className="rounded-full bg-brand px-4 py-1.5 text-xs font-semibold text-white"
                  >
                    Save
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditing(false)}
                    className="rounded-full border border-line px-4 py-1.5 text-xs"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <>
                <h1 className="font-display text-3xl font-bold">{user.displayName}</h1>
                {user.username ? (
                  <p className="font-mono text-sm text-muted">@{user.username}</p>
                ) : null}
                {isMe ? (
                  <button
                    type="button"
                    onClick={() => setEditing(true)}
                    className="mt-2 text-xs font-semibold text-brand-ink hover:underline"
                  >
                    Edit profile
                  </button>
                ) : null}
              </>
            )}
          </div>
        </div>

        <dl className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            ["Played", stats.gamesPlayed],
            ["Solved", stats.totalSolved],
            ["Streak", stats.currentStreak],
            ["This month", stats.solvesThisMonth],
          ].map(([label, value]) => (
            <div
              key={String(label)}
              className="rounded-xl border border-line bg-surface p-3"
            >
              <dt className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
                {label}
              </dt>
              <dd className="mt-1 font-display text-2xl font-bold">{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section>
        <h2 className="font-display text-xl font-bold">First-solved patterns</h2>
        <p className="mt-1 text-sm text-muted">
          Puzzle patterns this player claimed first.
        </p>
        {firstSolvedPatterns.length === 0 ? (
          <p className="mt-4 text-sm text-muted">No first-solves yet.</p>
        ) : (
          <ul className="mt-4 space-y-2">
            {firstSolvedPatterns.map((p) => (
              <li
                key={p.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-elev px-4 py-3"
              >
                <div>
                  <span className="rounded-full bg-brand/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-brand-ink">
                    {p.badge}
                  </span>
                  <span className="ml-2 text-sm font-semibold">{p.difficulty}</span>
                  <p className="mt-1 font-mono text-[10px] text-muted">
                    rating {p.challengeRating}
                    {p.firstSolvedAt
                      ? ` · ${new Date(p.firstSolvedAt).toLocaleDateString()}`
                      : ""}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2 className="font-display text-xl font-bold">Recent games</h2>
        <ul className="mt-4 space-y-2">
          {recentGames.map((g) => (
            <li
              key={g.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-elev px-4 py-3 text-sm"
            >
              <span>
                <span
                  className={`mr-2 rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold ${
                    g.status === "SOLVED"
                      ? "bg-signal/20 text-signal"
                      : g.status === "DESTROYED"
                        ? "bg-danger/15 text-danger"
                        : "bg-brand/15 text-brand-ink"
                  }`}
                >
                  {g.status}
                </span>
                {g.difficulty}
              </span>
              <span className="font-mono text-xs text-muted">
                {g.mistakes}/3 · {formatTime(g.elapsedSeconds)}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
