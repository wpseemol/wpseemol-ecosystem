"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { Board } from "@/components/Board";
import { BrandAdSlot } from "@/components/BrandAdSlot";
import { FlairButton } from "@/components/FlairButton";
import { GuestModePage } from "@/components/GuestModePage";
import { apiFetch } from "@/lib/auth";
import type { Cell, GameDto } from "@/lib/ttt";

const DEMO: Cell[] = ["", "X", "O", "X", "O", "", "", "X", ""];

export default function AiChannelPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [openTables, setOpenTables] = useState<GameDto[]>([]);

  useEffect(() => {
    if (!user) {
      setOpenTables([]);
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const data = await apiFetch<{ games: GameDto[] }>(
          "/v1/tictactoe/games",
        );
        if (cancelled) return;
        setOpenTables(
          data.games
            .filter(
              (g) =>
                g.mode === "ai_channel" &&
                (g.status === "waiting" || g.status === "active"),
            )
            .slice(0, 5),
        );
      } catch {
        if (!cancelled) setOpenTables([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user]);

  async function join() {
    setBusy(true);
    setError("");
    try {
      const data = await apiFetch<{ ok: boolean; game: GameDto }>(
        "/v1/tictactoe/games",
        { method: "POST", body: JSON.stringify({ mode: "ai_channel" }) },
      );
      router.push(`/game/${data.game.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not join");
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <p className="shell py-16 font-mono text-sm text-muted">Loading…</p>
    );
  }

  if (!user) {
    return <GuestModePage mode="ai-channel" />;
  }

  return (
    <div className="shell py-8 sm:py-12">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-6">
        <div>
          <p className="font-mono text-2xs uppercase tracking-[0.18em] text-muted">
            /play/ai-channel
          </p>
          <h1 className="mt-2 font-display text-3xl font-bold tracking-tight sm:text-4xl">
            AI channel
          </h1>
          <p className="mt-2 max-w-xl text-sm text-muted">
            Drop into a shared AI-hosted table — join an open seat or open a new
            one when the lobby is empty.
          </p>
        </div>
        <dl className="grid grid-cols-2 gap-2 text-center text-xs sm:gap-3">
          <div className="min-w-[4.5rem] rounded-xl border border-line bg-elev px-3 py-2">
            <dt className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
              Your tables
            </dt>
            <dd className="mt-0.5 font-display text-lg font-semibold">
              {openTables.length}
            </dd>
          </div>
          <div className="min-w-[4.5rem] rounded-xl border border-line bg-elev px-3 py-2">
            <dt className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
              Host
            </dt>
            <dd className="mt-0.5 font-display text-lg font-semibold text-brand-ink">
              AI
            </dd>
          </div>
        </dl>
      </header>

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
            aria-labelledby="channel-join"
            className="rounded-card border border-line bg-elev p-5 sm:p-6"
          >
            <div className="grid gap-6 sm:grid-cols-[minmax(0,12rem)_minmax(0,1fr)] sm:items-center">
              <div className="mx-auto w-full max-w-[12rem] opacity-90">
                <Board board={DEMO} disabled />
              </div>
              <div>
                <p className="font-mono text-2xs uppercase tracking-[0.14em] text-muted">
                  Lobby
                </p>
                <h2
                  id="channel-join"
                  className="mt-1 font-display text-xl font-semibold tracking-tight sm:text-2xl"
                >
                  Join or open a table
                </h2>
                <p className="mt-2 text-sm text-muted">
                  The server finds a waiting channel seat when available,
                  otherwise starts a fresh AI-hosted board for you.
                </p>
                <ul className="mt-4 space-y-2 text-sm text-muted">
                  <li className="flex gap-2">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500" />
                    No friend pick required
                  </li>
                  <li className="flex gap-2">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500" />
                    AI keeps the table paced and fair
                  </li>
                  <li className="flex gap-2">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500" />
                    Resume from your active list below
                  </li>
                </ul>
                <div className="mt-6 flex flex-wrap gap-3">
                  <FlairButton
                    variant="primary"
                    disabled={busy}
                    onClick={() => void join()}
                  >
                    {busy ? "Joining…" : "Join AI channel"}
                  </FlairButton>
                  <FlairButton href="/play/ai" variant="ghost">
                    Private vs AI
                  </FlairButton>
                </div>
              </div>
            </div>
          </section>

          {openTables.length > 0 ? (
            <section aria-labelledby="channel-yours">
              <h2
                id="channel-yours"
                className="font-display text-xl font-semibold tracking-tight"
              >
                Your channel games
              </h2>
              <ul className="mt-3 divide-y divide-line overflow-hidden rounded-card border border-line">
                {openTables.map((g) => (
                  <li key={g.id}>
                    <Link
                      href={`/game/${g.id}`}
                      className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 transition-colors hover:bg-surface"
                    >
                      <span className="font-mono text-xs text-body">
                        …{g.id.slice(-8)} · {g.status}
                      </span>
                      <span className="text-xs text-muted">Turn {g.turn}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <section aria-labelledby="channel-related">
            <h2
              id="channel-related"
              className="font-display text-xl font-semibold tracking-tight"
            >
              Other modes
            </h2>
            <ul className="mt-3 divide-y divide-line overflow-hidden rounded-card border border-line">
              <li>
                <Link
                  href="/play/online"
                  className="flex justify-between gap-2 px-4 py-3.5 text-sm hover:bg-surface"
                >
                  <span className="font-mono text-2xs uppercase tracking-[0.14em] text-brand-ink">
                    Online
                  </span>
                  <span className="text-muted">Challenge a friend</span>
                </Link>
              </li>
              <li>
                <Link
                  href="/friends"
                  className="flex justify-between gap-2 px-4 py-3.5 text-sm hover:bg-surface"
                >
                  <span className="font-mono text-2xs uppercase tracking-[0.14em] text-brand-ink">
                    Friends
                  </span>
                  <span className="text-muted">Grow your roster</span>
                </Link>
              </li>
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
