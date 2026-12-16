"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Board } from "@/components/Board";
import { useAuth } from "@/components/AuthProvider";
import { FlairButton } from "@/components/FlairButton";
import { apiFetch } from "@/lib/auth";
import { getMatchNote, saveMatchNote } from "@/lib/match-notes";
import type { GameDto } from "@/lib/ttt";

function formatWhen(iso: string) {
  try {
    return new Date(iso).toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

function resultLabel(g: GameDto) {
  if (g.status === "waiting") return "Waiting";
  if (g.status === "active") return `Turn ${g.turn}`;
  if (g.winner === "draw") return "Draw";
  if (g.winner) return `${g.winner} wins`;
  return g.status;
}

function friendlyError(raw: string) {
  if (/500|Internal/i.test(raw)) {
    return "Server error — try again in a moment. If it keeps happening, refresh the page.";
  }
  if (/Failed to fetch|NetworkError|network/i.test(raw)) {
    return "Could not reach the API. Check that the backend is running.";
  }
  return raw;
}

export default function GamePage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { user, loading } = useAuth();
  const [game, setGame] = useState<GameDto | null>(null);
  const [recent, setRecent] = useState<GameDto[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [noteSaved, setNoteSaved] = useState(false);

  const load = useCallback(async () => {
    const data = await apiFetch<{ game: GameDto }>(`/v1/tictactoe/games/${id}`);
    setGame(data.game);
  }, [id]);

  const loadRecent = useCallback(async () => {
    const data = await apiFetch<{ games: GameDto[] }>("/v1/tictactoe/games");
    setRecent(data.games.slice(0, 8));
  }, []);

  useEffect(() => {
    if (!user || !id) return;
    void load().catch((e) =>
      setError(
        friendlyError(e instanceof Error ? e.message : "Failed to load game"),
      ),
    );
    void loadRecent().catch(() => undefined);
    const t = setInterval(() => {
      void load().catch(() => undefined);
    }, 1500);
    return () => clearInterval(t);
  }, [user, id, load, loadRecent]);

  useEffect(() => {
    if (!user || !id) return;
    setNote(getMatchNote(user.id, id));
    setNoteSaved(false);
  }, [user, id]);

  useEffect(() => {
    if (!user || !id) return;
    const t = window.setTimeout(() => {
      saveMatchNote(user.id, id, note);
      setNoteSaved(true);
    }, 500);
    return () => window.clearTimeout(t);
  }, [note, user, id]);

  async function move(index: number) {
    if (!game || game.status !== "active") return;
    try {
      const data = await apiFetch<{ game: GameDto }>(
        `/v1/tictactoe/games/${id}/move`,
        { method: "POST", body: JSON.stringify({ index }) },
      );
      setGame(data.game);
      setError("");
      void loadRecent();
    } catch (e) {
      setError(
        friendlyError(e instanceof Error ? e.message : "Move failed"),
      );
    }
  }

  async function undo() {
    if (!game?.canUndo || busy) return;
    setBusy(true);
    setError("");
    try {
      const data = await apiFetch<{ game: GameDto }>(
        `/v1/tictactoe/games/${id}/undo`,
        { method: "POST" },
      );
      setGame(data.game);
      void loadRecent();
    } catch (e) {
      setError(
        friendlyError(e instanceof Error ? e.message : "Undo failed"),
      );
    } finally {
      setBusy(false);
    }
  }

  async function newAiGame() {
    setBusy(true);
    setError("");
    try {
      const data = await apiFetch<{ game: GameDto }>("/v1/tictactoe/games", {
        method: "POST",
        body: JSON.stringify({ mode: "ai" }),
      });
      router.push(`/game/${data.game.id}`);
    } catch (e) {
      setError(
        friendlyError(
          e instanceof Error ? e.message : "Could not start game",
        ),
      );
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <p className="shell py-12 font-mono text-sm text-muted sm:py-16">
        Loading…
      </p>
    );
  }

  if (!user) {
    return (
      <div className="shell py-12 text-center sm:py-16">
        <p className="text-muted">Sign in to view this game.</p>
        <FlairButton
          href={`/login?next=${encodeURIComponent(`/game/${id}`)}`}
          variant="primary"
          className="mt-6"
        >
          Sign in
        </FlairButton>
      </div>
    );
  }

  if (!game) {
    return (
      <div className="shell py-12 sm:py-16">
        <p className="font-mono text-sm text-muted">
          {error || "Loading board…"}
        </p>
        {error ? (
          <FlairButton
            variant="ghost"
            className="mt-4 px-4! py-2! text-sm!"
            onClick={() => {
              setError("");
              void load().catch((e) =>
                setError(
                  friendlyError(
                    e instanceof Error ? e.message : "Failed to load game",
                  ),
                ),
              );
            }}
          >
            Retry
          </FlairButton>
        ) : null}
      </div>
    );
  }

  const myMark =
    game.playerX?.id === user.id
      ? "X"
      : game.playerO?.id === user.id
        ? "O"
        : null;
  const myTurn =
    game.status === "active" &&
    myMark &&
    game.turn === myMark &&
    game.aiPlaysAs !== myMark;

  let statusLine = `Turn: ${game.turn}`;
  if (game.status === "waiting") statusLine = "Waiting for opponent…";
  if (game.status === "finished") {
    statusLine =
      game.winner === "draw"
        ? "Draw"
        : game.winner
          ? `${game.winner} wins`
          : "Finished";
  }

  const xLabel = game.playerX?.name || game.playerX?.email || "—";
  const oLabel =
    game.aiPlaysAs === "O"
      ? "AI"
      : game.playerO?.name || game.playerO?.email || "—";

  return (
    <div className="shell py-6 sm:py-10">
      {/* Mobile-first: board first, then info / history */}
      <div className="mx-auto grid max-w-5xl gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(14rem,18rem)] lg:items-start lg:gap-10">
        <section className="min-w-0">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="min-w-0">
              <p className="font-mono text-2xs uppercase tracking-[0.18em] text-muted">
                {game.mode.replace("_", " ")}
              </p>
              <h1 className="mt-1 font-display text-2xl font-bold tracking-tight sm:text-3xl">
                {statusLine}
              </h1>
              <p className="mt-1.5 text-sm text-muted">
                <span className="text-body">X</span> {xLabel}
                <span className="mx-1.5 text-muted/60">·</span>
                <span className="text-body">O</span> {oLabel}
              </p>
            </div>
            {myTurn ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-400/40 bg-brand-500/10 px-2.5 py-1 font-mono text-2xs uppercase tracking-[0.12em] text-brand-ink">
                Your move
              </span>
            ) : null}
          </div>

          <dl className="mt-4 grid grid-cols-3 gap-2 text-xs">
            <div className="rounded-xl border border-line bg-elev px-2.5 py-2 sm:px-3">
              <dt className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
                Match
              </dt>
              <dd className="mt-0.5 truncate font-mono text-body">
                …{game.id.slice(-8)}
              </dd>
            </div>
            <div className="rounded-xl border border-line bg-elev px-2.5 py-2 sm:px-3">
              <dt className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
                Updated
              </dt>
              <dd className="mt-0.5 text-body">{formatWhen(game.updatedAt)}</dd>
            </div>
            <div className="rounded-xl border border-line bg-elev px-2.5 py-2 sm:px-3">
              <dt className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
                Moves
              </dt>
              <dd className="mt-0.5 text-body">
                {game.moveHistory?.length ?? 0}
              </dd>
            </div>
          </dl>

          {error ? (
            <p
              role="alert"
              className="mt-3 rounded-xl border border-danger/40 bg-[color-mix(in_srgb,var(--danger)_10%,transparent)] px-3 py-2 text-sm text-danger"
            >
              {error}
            </p>
          ) : null}

          <div className="mx-auto mt-5 w-full max-w-[min(100%,22rem)] sm:mt-6 sm:max-w-sm">
            <Board
              board={game.board}
              disabled={!myTurn}
              highlightTurn={Boolean(myTurn)}
              onMove={(i) => void move(i)}
            />
          </div>

          <div className="mt-5 flex flex-wrap gap-2 sm:mt-6">
            {game.mode === "ai" ? (
              <FlairButton
                variant="ghost"
                className="min-h-11 flex-1 px-4! py-2.5! text-sm! sm:flex-none"
                disabled={!game.canUndo || busy}
                onClick={() => void undo()}
              >
                Undo
              </FlairButton>
            ) : null}
            <FlairButton
              variant="primary"
              className="min-h-11 flex-1 px-4! py-2.5! text-sm! sm:flex-none"
              disabled={busy}
              onClick={() => void newAiGame()}
            >
              New vs AI
            </FlairButton>
            <FlairButton
              href="/play/online"
              variant="ghost"
              className="min-h-11 px-4! py-2.5! text-sm!"
            >
              Online
            </FlairButton>
            <FlairButton
              href="/friends"
              variant="ghost"
              className="min-h-11 px-4! py-2.5! text-sm!"
            >
              Friends
            </FlairButton>
          </div>

          <label className="mt-6 block sm:mt-8">
            <span className="flex items-center justify-between gap-2">
              <span className="font-mono text-2xs uppercase tracking-[0.14em] text-muted">
                Match note
              </span>
              <span className="text-[11px] text-muted">
                {noteSaved ? "Saved on device" : "Saving…"}
              </span>
            </span>
            <textarea
              value={note}
              onChange={(e) => {
                setNote(e.target.value);
                setNoteSaved(false);
              }}
              rows={3}
              placeholder="Private note for this match…"
              className="mt-2 w-full resize-y rounded-xl border border-line bg-elev px-3 py-2.5 text-base text-body outline-none focus:border-brand-400 sm:text-sm"
            />
          </label>
        </section>

        <aside className="min-w-0">
          <div className="rounded-card border border-line bg-elev p-4">
            <p className="font-mono text-2xs uppercase tracking-[0.14em] text-muted">
              Recent games
            </p>
            <ul className="mt-3 max-h-64 space-y-1.5 overflow-y-auto sm:max-h-none">
              {recent.length === 0 ? (
                <li className="text-sm text-muted">No history yet.</li>
              ) : (
                recent.map((g) => (
                  <li key={g.id}>
                    <Link
                      href={`/game/${g.id}`}
                      className={`block rounded-lg border px-3 py-2.5 text-sm transition-colors active:bg-surface ${
                        g.id === game.id
                          ? "border-brand-400 bg-brand-500/10 text-body"
                          : "border-transparent hover:border-line hover:bg-surface"
                      }`}
                    >
                      <span className="font-medium capitalize">
                        {g.mode.replace("_", " ")}
                      </span>
                      <span className="mx-1.5 text-muted">·</span>
                      <span className="text-muted">{resultLabel(g)}</span>
                      <span className="mt-0.5 block font-mono text-[10px] text-muted">
                        {formatWhen(g.updatedAt)}
                      </span>
                    </Link>
                  </li>
                ))
              )}
            </ul>
            <Link
              href="/account"
              className="mt-3 inline-block min-h-10 py-2 text-xs text-muted transition-colors hover:text-brand-ink"
            >
              Account &amp; profile →
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
