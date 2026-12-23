"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { FlairButton } from "@/components/FlairButton";
import { InlineAd } from "@/components/InlineAd";
import { UserAvatar } from "@/components/UserAvatar";
import {
  fetchSudokuProfile,
  type SudokuProfilePayload,
} from "@/lib/api-client";
import { avatarSrc, displayName } from "@/lib/auth";

function formatTime(sec: number) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}m ${s}s`;
}

export default function ProfilePage() {
  const params = useParams();
  const id = String(params.id ?? "");
  const [data, setData] = useState<SudokuProfilePayload | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    void (async () => {
      try {
        const res = await fetchSudokuProfile(id);
        setData(res);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Failed to load profile.");
      }
    })();
  }, [id]);

  if (error && !data) {
    return (
      <main className="shell py-16 text-center">
        <p className="text-danger">{error}</p>
        <Link href="/play" className="mt-4 inline-block text-brand-ink">
          ← Back to Playground
        </Link>
      </main>
    );
  }

  if (!data) {
    return (
      <main className="shell py-16">
        <div className="h-44 animate-pulse rounded-2xl bg-surface" />
      </main>
    );
  }

  const { isMe, profile, stats, awards, firstSolvedPatterns, recentGames } = data;

  return (
    <main className="shell flex flex-col gap-8 py-8 sm:py-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/play" className="font-mono text-sm text-brand-ink">
          ← Playground
        </Link>
        {isMe ? (
          <FlairButton
            href="/account"
            variant="stroke"
            className="px-4! py-2! text-xs!"
          >
            Edit Account &amp; Winner Ad
          </FlairButton>
        ) : null}
      </div>

      <section className="rounded-2xl border border-line bg-elev p-6">
        <div className="flex flex-wrap items-center gap-4">
          <UserAvatar
            src={avatarSrc(profile)}
            name={displayName(profile)}
            size={76}
          />
          <div className="min-w-0 flex-1">
            <h1 className="font-display text-3xl font-bold text-body">
              {displayName(profile)}
            </h1>
            {profile.username ? (
              <p className="font-mono text-sm text-muted">
                @{profile.username}
              </p>
            ) : null}
            {awards.length > 0 ? (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {awards.map((a) => (
                  <span
                    key={a.id}
                    className="rounded-full bg-brand/15 px-2.5 py-0.5 font-mono text-2xs font-semibold text-brand-ink uppercase"
                  >
                    {a.periodType === "year"
                      ? `${a.periodKey} Yearly Champion`
                      : `${a.periodKey} Monthly Champion`}
                  </span>
                ))}
              </div>
            ) : null}
          </div>
        </div>

        <dl className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {[
            ["Played", stats.gamesPlayed],
            ["Solved", stats.totalSolved],
            ["Disqualified", stats.disqualified],
            ["Month Points", stats.monthPoints.toLocaleString()],
            ["Year Points", stats.yearPoints.toLocaleString()],
            ["Streak", stats.currentStreak],
          ].map(([label, value]) => (
            <div
              key={String(label)}
              className="rounded-xl border border-line bg-surface p-3"
            >
              <dt className="font-mono text-[10px] tracking-[0.12em] text-muted uppercase">
                {label}
              </dt>
              <dd className="mt-1 font-display text-2xl font-bold text-body">
                {value}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <InlineAd pool={["banner", "responsive"]} />

      <section>
        <h2 className="font-display text-xl font-bold text-body">
          First-solved patterns
        </h2>
        <p className="mt-1 text-sm text-muted">
          Verified server puzzle patterns claimed first by this player.
        </p>
        {firstSolvedPatterns.length === 0 ? (
          <p className="mt-4 text-sm text-muted">No first-solves claimed yet.</p>
        ) : (
          <ul className="mt-4 grid gap-2 sm:grid-cols-2">
            {firstSolvedPatterns.map((p) => (
              <li
                key={p.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-elev px-4 py-3"
              >
                <div>
                  <span className="rounded-full bg-brand/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-brand-ink">
                    {p.badge}
                  </span>
                  <span className="ml-2 text-sm font-semibold capitalize text-body">
                    {p.difficulty}
                  </span>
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
        <h2 className="font-display text-xl font-bold text-body">Recent games</h2>
        {recentGames.length === 0 ? (
          <p className="mt-4 text-sm text-muted">No games recorded yet.</p>
        ) : (
          <ul className="mt-4 space-y-2">
            {recentGames.map((g) => (
              <li
                key={g.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-elev px-4 py-3 text-sm"
              >
                <span className="flex items-center gap-2">
                  <span
                    className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                      g.status === "solved"
                        ? "bg-signal/20 text-signal"
                        : g.status === "disqualified"
                          ? "bg-danger/15 text-danger"
                          : "bg-brand/15 text-brand-ink"
                    }`}
                  >
                    {g.status}
                  </span>
                  <span className="font-semibold capitalize text-body">
                    {g.difficulty}
                  </span>
                  {g.pointsAwarded > 0 ? (
                    <span className="font-mono text-xs text-brand-ink">
                      +{g.pointsAwarded} pts
                    </span>
                  ) : null}
                </span>
                <span className="font-mono text-xs text-muted">
                  {g.mistakes}/3 mistakes · {formatTime(g.durationSec)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
