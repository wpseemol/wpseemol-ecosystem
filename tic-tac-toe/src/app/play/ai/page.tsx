"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { BrandAdSlot } from "@/components/BrandAdSlot";
import { FlairButton } from "@/components/FlairButton";
import { GuestModePage } from "@/components/GuestModePage";
import { apiFetch, displayName } from "@/lib/auth";
import {
  AI_DIFFICULTIES,
  getSavedAiDifficulty,
  saveAiDifficulty,
  type AiDifficulty,
  type GameDto,
} from "@/lib/ttt";

function formatWhen(iso: string) {
  try {
    return new Intl.DateTimeFormat(undefined, {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function resultLabel(g: GameDto) {
  if (g.status === "active") return "In progress";
  if (g.winner === "X") return "You won";
  if (g.winner === "O") return "AI won";
  return "Draw";
}

export default function PlayAiPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [difficulty, setDifficulty] = useState<AiDifficulty>("medium");
  const [recent, setRecent] = useState<GameDto[]>([]);

  useEffect(() => {
    setDifficulty(getSavedAiDifficulty());
  }, []);

  useEffect(() => {
    if (!user) {
      setRecent([]);
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const data = await apiFetch<{ games: GameDto[] }>(
          "/v1/tictactoe/games",
        );
        if (cancelled) return;
        setRecent(
          data.games
            .filter((g) => g.mode === "ai")
            .slice(0, 6),
        );
      } catch {
        if (!cancelled) setRecent([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user]);

  function chooseDifficulty(level: AiDifficulty) {
    setDifficulty(level);
    saveAiDifficulty(level);
  }

  async function start() {
    setBusy(true);
    setError("");
    try {
      saveAiDifficulty(difficulty);
      const data = await apiFetch<{ ok: boolean; game: GameDto }>(
        "/v1/tictactoe/games",
        {
          method: "POST",
          body: JSON.stringify({ mode: "ai", difficulty }),
        },
      );
      router.push(`/game/${data.game.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not start game");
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
    return <GuestModePage mode="ai" />;
  }

  const active = recent.filter((g) => g.status === "active");
  const finished = recent.filter((g) => g.status !== "active");

  return (
    <div className="shell py-8 sm:py-12">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-6">
        <div>
          <p className="font-mono text-2xs uppercase tracking-[0.18em] text-muted">
            /play/ai
          </p>
          <h1 className="mt-2 font-display text-3xl font-bold tracking-tight sm:text-4xl">
            Play vs AI
          </h1>
          <p className="mt-2 max-w-xl text-sm text-muted">
            You are X. Pick a difficulty — Easy slips often, Medium is fair,
            Hard never misses. Matches save to your history.
          </p>
        </div>
        <dl className="grid grid-cols-2 gap-2 text-center text-xs sm:gap-3">
          <div className="min-w-[4.5rem] rounded-xl border border-line bg-elev px-3 py-2">
            <dt className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
              Active
            </dt>
            <dd className="mt-0.5 font-display text-lg font-semibold">
              {active.length}
            </dd>
          </div>
          <div className="min-w-[4.5rem] rounded-xl border border-line bg-elev px-3 py-2">
            <dt className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
              Recent
            </dt>
            <dd className="mt-0.5 font-display text-lg font-semibold">
              {finished.length}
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
            aria-labelledby="ai-match-setup"
            className="rounded-card border border-line bg-elev p-5 sm:p-6"
          >
            <p className="font-mono text-2xs uppercase tracking-[0.14em] text-muted">
              Match setup
            </p>
            <h2
              id="ai-match-setup"
              className="mt-1 font-display text-xl font-semibold tracking-tight sm:text-2xl"
            >
              New duel
            </h2>

            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-line bg-surface px-4 py-3">
                <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
                  You · X
                </p>
                <p className="mt-1 truncate font-display text-base font-semibold">
                  {displayName(user)}
                </p>
              </div>
              <div className="rounded-xl border border-line bg-surface px-4 py-3">
                <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
                  Opponent · O
                </p>
                <p className="mt-1 font-display text-base font-semibold text-brand-ink">
                  Arena AI
                </p>
                <p className="mt-0.5 text-xs capitalize text-muted">
                  {difficulty} difficulty
                </p>
              </div>
            </div>

            <fieldset className="mt-5">
              <legend className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
                Difficulty
              </legend>
              <div className="mt-2 grid gap-2 sm:grid-cols-3">
                {AI_DIFFICULTIES.map((opt) => {
                  const selected = difficulty === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => chooseDifficulty(opt.id)}
                      className={`rounded-xl border px-3 py-3 text-left transition ${
                        selected
                          ? "border-brand-400 bg-brand-500/10"
                          : "border-line bg-surface hover:border-brand-400/50"
                      }`}
                    >
                      <span className="block font-display text-sm font-semibold text-body">
                        {opt.label}
                      </span>
                      <span className="mt-0.5 block text-xs text-muted">
                        {opt.blurb}
                      </span>
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <div className="mt-6 flex flex-wrap gap-3">
              <FlairButton
                variant="primary"
                disabled={busy}
                onClick={() => void start()}
              >
                {busy ? "Starting…" : `Start · ${difficulty}`}
              </FlairButton>
              <FlairButton href="/play/online" variant="ghost">
                Play online instead
              </FlairButton>
            </div>
          </section>

          {active.length > 0 ? (
            <section aria-labelledby="ai-active-heading">
              <h2
                id="ai-active-heading"
                className="font-display text-xl font-semibold tracking-tight"
              >
                Continue
              </h2>
              <ul className="mt-3 divide-y divide-line overflow-hidden rounded-card border border-line">
                {active.map((g) => (
                  <li key={g.id}>
                    <Link
                      href={`/game/${g.id}`}
                      className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 transition-colors hover:bg-surface"
                    >
                      <span className="font-mono text-xs text-body">
                        …{g.id.slice(-8)}
                        {g.aiDifficulty ? (
                          <span className="ml-2 capitalize text-muted">
                            · {g.aiDifficulty}
                          </span>
                        ) : null}
                      </span>
                      <span className="text-xs text-muted">
                        {formatWhen(g.updatedAt)} ·{" "}
                        {g.moveHistory?.length ?? 0} moves
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {finished.length > 0 ? (
            <section aria-labelledby="ai-recent-heading">
              <h2
                id="ai-recent-heading"
                className="font-display text-xl font-semibold tracking-tight"
              >
                Recent results
              </h2>
              <ul className="mt-3 divide-y divide-line overflow-hidden rounded-card border border-line">
                {finished.map((g) => (
                  <li key={g.id}>
                    <Link
                      href={`/game/${g.id}`}
                      className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 transition-colors hover:bg-surface"
                    >
                      <span className="text-sm text-body">
                        {resultLabel(g)}
                        {g.aiDifficulty ? (
                          <span className="ml-1.5 capitalize text-muted">
                            · {g.aiDifficulty}
                          </span>
                        ) : null}
                      </span>
                      <span className="font-mono text-2xs text-muted">
                        {formatWhen(g.updatedAt)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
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
          <BrandAdSlot
            format="banner"
            allowEmpty={false}
            className="!max-w-none shadow-lg lg:hidden"
          />
        </aside>
      </div>
    </div>
  );
}
