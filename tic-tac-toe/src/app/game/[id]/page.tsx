"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Board } from "@/components/Board";
import { useAuth } from "@/components/AuthProvider";
import { FlairButton } from "@/components/FlairButton";
import { InlineAd } from "@/components/InlineAd";
import { ShareGameButton } from "@/components/record/ShareGameButton";
import { UserAvatar } from "@/components/UserAvatar";
import { WinMoment, type MatchTally } from "@/components/WinMoment";
import { ApiError, apiFetch } from "@/lib/auth";
import { winnerOf } from "@/lib/local-game";
import { getMatchNote, saveMatchNote } from "@/lib/match-notes";
import {
  getSavedAiDifficulty,
  playerAvatarSrc,
  playerLabel,
  type Cell,
  type GameDto,
  type GamePlayer,
} from "@/lib/ttt";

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

function timeAgo(iso: string, now: number): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return "—";
  const s = Math.max(0, Math.round((now - then) / 1000));
  if (s < 45) return "Just now";
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} hr${h === 1 ? "" : "s"} ago`;
  const d = Math.round(h / 24);
  if (d === 1) return "Yesterday";
  if (d < 7) return `${d} days ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

/** Relative time ("5 min ago") that refreshes itself; full date on hover. */
function TimeAgo({ iso }: { iso: string }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, []);
  return (
    <time dateTime={iso} title={formatWhen(iso)}>
      {timeAgo(iso, now)}
    </time>
  );
}

function resultLabel(g: GameDto) {
  if (g.status === "waiting") return "Waiting";
  if (g.status === "abandoned") return "Ended";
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

/** Wins / draws / losses over recent finished games of the same kind (same opponent online). */
function matchTally(current: GameDto, recent: GameDto[], userId: string): MatchTally {
  const opponentId = (g: GameDto) =>
    g.playerX?.id === userId ? g.playerO?.id : g.playerX?.id;
  const games = [current, ...recent.filter((g) => g.id !== current.id)]
    .filter(
      (g) =>
        g.status === "finished" &&
        g.mode === current.mode &&
        (current.mode !== "pvp" || opponentId(g) === opponentId(current)),
    )
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());

  const result = (g: GameDto) => {
    if (g.winner === "draw" || !g.winner) return "draw" as const;
    const mine = g.playerX?.id === userId ? "X" : g.playerO?.id === userId ? "O" : null;
    return g.winner === mine ? ("win" as const) : ("loss" as const);
  };

  const tally: MatchTally = { wins: 0, losses: 0, draws: 0, streak: 0 };
  let streakOpen = true;
  for (const g of games) {
    const r = result(g);
    if (r === "win") tally.wins++;
    else if (r === "loss") tally.losses++;
    else tally.draws++;
    if (streakOpen && r === "win") tally.streak++;
    else streakOpen = false;
  }
  return tally;
}

function sleep(ms: number) {
  return new Promise<void>((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

function UndoIcon({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
    >
      <path d="M9 14 4 9l5-5" />
      <path d="M4 9h10.5a5.5 5.5 0 1 1 0 11H11" />
    </svg>
  );
}

function RedoIcon({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
    >
      <path d="m15 14 5-5-5-5" />
      <path d="M20 9H9.5a5.5 5.5 0 1 0 0 11H13" />
    </svg>
  );
}

function AiAvatar({ size = 36 }: { size?: number }) {
  return (
    <div
      className="grid shrink-0 place-items-center rounded-full border border-brand-400/40 bg-brand-500/15 text-brand-400"
      style={{ width: size, height: size }}
      aria-hidden
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-[55%] w-[55%]"
      >
        <rect x="5" y="8" width="14" height="10" rx="2" />
        <path d="M9 8V6a3 3 0 0 1 6 0v2" />
        <circle cx="9.5" cy="13" r="1" fill="currentColor" stroke="none" />
        <circle cx="14.5" cy="13" r="1" fill="currentColor" stroke="none" />
        <path d="M12 3v2M8 18v1.5M16 18v1.5" />
      </svg>
    </div>
  );
}

function PlayerChip({
  mark,
  player,
  isAi,
  active,
}: {
  mark: "X" | "O";
  player: GamePlayer | null;
  isAi: boolean;
  active?: boolean;
}) {
  const label = isAi ? "AI" : playerLabel(player);
  const handle = isAi
    ? "computer"
    : player?.username
      ? `@${player.username}`
      : "player";

  return (
    <div
      className={`flex min-w-0 items-center gap-2.5 rounded-xl border px-2.5 py-2 transition-colors ${
        active
          ? "border-brand-400/50 bg-brand-500/10"
          : "border-line bg-elev"
      }`}
    >
      {isAi ? (
        <AiAvatar size={36} />
      ) : (
        <UserAvatar src={playerAvatarSrc(player)} name={label} size={36} />
      )}
      <div className="min-w-0">
        <p className="truncate text-sm font-medium text-body">
          <span
            className={`mr-1.5 font-display font-bold ${
              mark === "O" ? "text-brand-400" : "text-brand-ink"
            }`}
          >
            {mark}
          </span>
          {label}
        </p>
        <p className="truncate font-mono text-[10px] uppercase tracking-widest text-muted">
          {handle}
        </p>
      </div>
    </div>
  );
}

export default function GamePage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { user, loading } = useAuth();
  const [game, setGame] = useState<GameDto | null>(null);
  const [displayBoard, setDisplayBoard] = useState<Cell[] | null>(null);
  const [recent, setRecent] = useState<GameDto[]>([]);
  const [error, setError] = useState("");
  const [rematchMsg, setRematchMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [aiThinking, setAiThinking] = useState(false);
  const [redoStack, setRedoStack] = useState<number[]>([]);
  const [celebrate, setCelebrate] = useState(false);
  const [winOpen, setWinOpen] = useState(false);
  const [note, setNote] = useState("");
  const [noteSaved, setNoteSaved] = useState(false);
  const moveLock = useRef(false);
  const prevStatus = useRef<string | null>(null);
  const celebratedKey = useRef<string | null>(null);
  const winTimers = useRef<number[]>([]);

  const load = useCallback(async () => {
    const data = await apiFetch<{ game: GameDto }>(`/v1/tictactoe/games/${encodeURIComponent(id)}`);
    setGame(data.game);
    if (!moveLock.current) {
      setDisplayBoard(null);
      setAiThinking(false);
    }
  }, [id]);

  const loadRecent = useCallback(async () => {
    const data = await apiFetch<{ games: GameDto[] }>("/v1/tictactoe/games");
    setRecent(data.games.slice(0, 8));
  }, []);

  useEffect(() => {
    if (!user || !id) return;
    setGame(null);
    setError("");
    setRematchMsg("");
    void load().catch((e) =>
      setError(
        friendlyError(e instanceof Error ? e.message : "Failed to load game"),
      ),
    );
    void loadRecent().catch(() => undefined);
  }, [user, id, load, loadRecent]);

  // Only poll live multiplayer/channel games while the tab is visible; solo vs AI & finished games never change externally.
  const needsLivePoll = Boolean(
    user &&
      id &&
      game &&
      game.mode !== "ai" &&
      (game.status === "waiting" || game.status === "active"),
  );

  useEffect(() => {
    if (!needsLivePoll) return;
    const tick = () => {
      if (moveLock.current || document.visibilityState !== "visible") return;
      void load().catch(() => undefined);
    };
    const t = window.setInterval(tick, 1500);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(t);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [needsLivePoll, load]);

  useEffect(() => {
    if (!user || !id) return;
    setNote(getMatchNote(user.id, id));
    setNoteSaved(false);
    setRedoStack([]);
    setCelebrate(false);
    setWinOpen(false);
    prevStatus.current = null;
    celebratedKey.current = null;
  }, [user, id]);

  useEffect(() => {
    if (!game || !user) return;
    const finished = game.status === "finished";
    const wasActive = prevStatus.current === "active";
    prevStatus.current = game.status;

    if (!finished || !wasActive) return;

    const key = `${game.id}:${game.winner ?? "none"}`;
    if (celebratedKey.current === key) return;
    celebratedKey.current = key;
    // Let the winning line glow on the board before the popup covers it.
    winTimers.current.push(
      window.setTimeout(() => setCelebrate(true), 0),
      window.setTimeout(() => {
        if (celebratedKey.current === key) setWinOpen(true);
      }, 950),
    );
  }, [game, user]);

  useEffect(() => {
    const list = winTimers.current;
    return () => {
      list.forEach((t) => window.clearTimeout(t));
      list.length = 0;
    };
  }, [id]);

  const closeWinMoment = useCallback(() => {
    setWinOpen(false);
  }, []);

  useEffect(() => {
    if (!user || !id) return;
    const t = window.setTimeout(() => {
      saveMatchNote(user.id, id, note);
      setNoteSaved(true);
    }, 500);
    return () => window.clearTimeout(t);
  }, [note, user, id]);

  async function move(index: number, opts?: { fromRedo?: boolean }) {
    if (!game || game.status !== "active" || moveLock.current) return;

    const myMark =
      game.playerX?.id === user?.id
        ? "X"
        : game.playerO?.id === user?.id
          ? "O"
          : null;
    if (!myMark || game.turn !== myMark || game.aiPlaysAs === myMark) return;
    if (game.board[index]) return;

    moveLock.current = true;
    setError("");
    if (!opts?.fromRedo) setRedoStack([]);

    const optimistic = [...game.board] as Cell[];
    optimistic[index] = myMark;
    setDisplayBoard(optimistic);

    const expectsAi =
      (game.mode === "ai" || game.mode === "ai_channel") &&
      Boolean(game.aiPlaysAs) &&
      game.status === "active";

    if (expectsAi) setAiThinking(true);

    const started = Date.now();
    try {
      const data = await apiFetch<{ game: GameDto }>(
        `/v1/tictactoe/games/${encodeURIComponent(id)}/move`,
        { method: "POST", body: JSON.stringify({ index }) },
      );

      if (expectsAi && data.game.moveHistory && data.game.moveHistory.length > (game.moveHistory?.length ?? 0) + 1) {
        const elapsed = Date.now() - started;
        const wait = Math.max(0, 700 - elapsed);
        if (wait) await sleep(wait);
      }

      setGame(data.game);
      setDisplayBoard(null);
      void loadRecent();
    } catch (e) {
      setDisplayBoard(null);
      if (e instanceof ApiError && e.status === 409) {
        void load().catch(() => undefined);
      } else {
        setError(
          friendlyError(e instanceof Error ? e.message : "Move failed"),
        );
      }
    } finally {
      setAiThinking(false);
      moveLock.current = false;
    }
  }

  async function undo() {
    if (!game?.canUndo || busy || moveLock.current) return;
    const history = game.moveHistory ?? [];
    if (history.length === 0) return;

    const humanMove =
      history.length >= 2
        ? history[history.length - 2]!
        : history[history.length - 1]!;

    setBusy(true);
    setError("");
    try {
      const data = await apiFetch<{ game: GameDto }>(
        `/v1/tictactoe/games/${id}/undo`,
        { method: "POST" },
      );
      setGame(data.game);
      setDisplayBoard(null);
      setRedoStack((prev) => [...prev, humanMove]);
      void loadRecent();
    } catch (e) {
      setError(
        friendlyError(e instanceof Error ? e.message : "Undo failed"),
      );
    } finally {
      setBusy(false);
    }
  }

  async function redo() {
    if (redoStack.length === 0 || busy || moveLock.current || !game) return;
    if (game.status !== "active") return;
    const next = redoStack[redoStack.length - 1];
    if (next == null) return;
    setRedoStack((prev) => prev.slice(0, -1));
    await move(next, { fromRedo: true });
  }

  async function startNewGame(modeOverride?: "ai" | "ai_channel") {
    const mode = modeOverride || game?.mode || "ai";
    if (mode !== "ai" && mode !== "ai_channel") {
      router.push("/play/ai");
      return;
    }

    setBusy(true);
    setError("");
    setWinOpen(false);
    try {
      const body: { mode: "ai" | "ai_channel"; difficulty?: string } = {
        mode,
      };
      if (mode === "ai") {
        body.difficulty = game?.aiDifficulty || getSavedAiDifficulty();
      }
      const data = await apiFetch<{ game: GameDto }>("/v1/tictactoe/games", {
        method: "POST",
        body: JSON.stringify(body),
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

  async function resignGame() {
    if (!game || busy || moveLock.current) return;
    setBusy(true);
    setError("");
    try {
      const data = await apiFetch<{ game: GameDto }>(
        `/v1/tictactoe/games/${encodeURIComponent(id)}/resign`,
        { method: "POST" },
      );
      setGame(data.game);
      void loadRecent();
    } catch (e) {
      setError(
        friendlyError(e instanceof Error ? e.message : "Could not end game"),
      );
    } finally {
      setBusy(false);
    }
  }

  async function challengeRematch(opponentId: string) {
    setBusy(true);
    setError("");
    setRematchMsg("");
    try {
      const data = await apiFetch<{
        matched?: boolean;
        already?: boolean;
        game?: GameDto;
      }>("/v1/tictactoe/play-requests", {
        method: "POST",
        body: JSON.stringify({ userId: opponentId }),
      });
      if (data.matched && data.game) {
        router.push(`/game/${data.game.id}`);
        return;
      }
      setRematchMsg(
        data.already
          ? "Rematch challenge already waiting for them."
          : "Rematch challenge sent!",
      );
    } catch (e) {
      setError(
        friendlyError(e instanceof Error ? e.message : "Could not send rematch"),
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
    game.aiPlaysAs !== myMark &&
    !aiThinking;

  let statusLine = `Turn: ${game.turn}`;
  if (aiThinking) statusLine = "AI is thinking…";
  else if (game.status === "waiting") statusLine = "Waiting for opponent…";
  else if (game.status === "abandoned") statusLine = "Match ended";
  else if (game.status === "finished") {
    statusLine =
      game.winner === "draw"
        ? "Draw"
        : game.winner
          ? `${game.winner} wins`
          : "Finished";
  }

  const xIsAi = game.aiPlaysAs === "X";
  const oIsAi = game.aiPlaysAs === "O";
  const boardCells = displayBoard ?? game.board;
  const { line: winLine } = winnerOf(boardCells);
  const canRedo =
    redoStack.length > 0 &&
    game.mode === "ai" &&
    game.status === "active" &&
    !busy &&
    !aiThinking;

  let winOutcome: "you" | "ai" | "opponent" | "draw" = "draw";
  if (game.winner === "draw") winOutcome = "draw";
  else if (game.winner && myMark && game.winner === myMark) winOutcome = "you";
  else if (game.winner && game.aiPlaysAs === game.winner) winOutcome = "ai";
  else if (game.winner) winOutcome = "opponent";

  const canRematch = game.mode === "ai" || game.mode === "ai_channel";
  const isPlayer = Boolean(user && (game.playerX?.id === user.id || game.playerO?.id === user.id));
  const opponentPlayer =
    myMark === "X" ? game.playerO : myMark === "O" ? game.playerX : null;
  const rematchLabel =
    game.mode === "ai_channel" ? "Next channel game" : "Play again";
  const finished = game.status === "finished";
  const over = game.status === "finished" || game.status === "abandoned";
  const hasMoves = (game.moveHistory?.length ?? game.board.filter(Boolean).length) > 0;
  const opponentLabel =
    game.aiPlaysAs && game.aiPlaysAs !== myMark ? "AI" : playerLabel(opponentPlayer);
  const tally = finished && isPlayer ? matchTally(game, recent, user.id) : null;
  const durationSec = Math.max(
    0,
    Math.round((new Date(game.updatedAt).getTime() - new Date(game.createdAt).getTime()) / 1000),
  );

  return (
    <div className="shell py-6 sm:py-10">
      <WinMoment
        open={winOpen}
        matchKey={game.id}
        outcome={winOutcome}
        opponentLabel={opponentLabel}
        moves={game.moveHistory?.length ?? game.board.filter(Boolean).length}
        durationSec={durationSec}
        tally={tally}
        autoNext={canRematch}
        nextLabel={game.mode === "ai_channel" ? "Next channel game" : "Play again"}
        nextBusy={busy}
        onNext={canRematch ? () => void startNewGame() : undefined}
        onClose={closeWinMoment}
        actions={
          !canRematch && isPlayer ? (
            <>
              {opponentPlayer ? (
                <FlairButton
                  variant="primary"
                  className="min-h-11 px-4! py-2.5! text-sm!"
                  disabled={busy}
                  onClick={() => void challengeRematch(opponentPlayer.id)}
                >
                  {busy ? "Sending…" : rematchMsg ? "Challenge sent ✓" : "Challenge rematch"}
                </FlairButton>
              ) : null}
              <ShareGameButton key={game.id} gameId={game.id} />
            </>
          ) : null
        }
      />
      <div className="mx-auto grid max-w-5xl gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(14rem,18rem)] lg:items-start lg:gap-10">
        <section className="min-w-0">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="min-w-0">
              <p className="font-mono text-2xs uppercase tracking-[0.18em] text-muted">
                {game.mode.replace("_", " ")}
                {game.aiDifficulty ? ` · ${game.aiDifficulty}` : ""}
              </p>
              <h1 className="mt-1 font-display text-2xl font-bold tracking-tight sm:text-3xl">
                {statusLine}
              </h1>
            </div>
            {myTurn ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-400/40 bg-brand-500/10 px-2.5 py-1 font-mono text-2xs uppercase tracking-[0.12em] text-brand-ink">
                Your move
              </span>
            ) : null}
            {aiThinking ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-400/40 bg-brand-500/10 px-2.5 py-1 font-mono text-2xs uppercase tracking-[0.12em] text-brand-ink">
                <span className="ai-think-dots" aria-hidden>
                  <span />
                  <span />
                  <span />
                </span>
                Thinking
              </span>
            ) : null}
          </div>

          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            <PlayerChip
              mark="X"
              player={game.playerX}
              isAi={xIsAi}
              active={
                (game.status === "active" && game.turn === "X" && !aiThinking) ||
                (aiThinking && game.aiPlaysAs === "X")
              }
            />
            <PlayerChip
              mark="O"
              player={game.playerO}
              isAi={oIsAi}
              active={
                (game.status === "active" && game.turn === "O" && !aiThinking) ||
                (aiThinking && game.aiPlaysAs === "O")
              }
            />
          </div>

          <dl className="mt-4 grid grid-cols-3 gap-2 text-xs">
            <div className="rounded-xl border border-line bg-elev px-2.5 py-2 sm:px-3">
              <dt className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
                Started
              </dt>
              <dd className="mt-0.5 truncate text-body">
                <TimeAgo iso={game.createdAt} />
              </dd>
            </div>
            <div className="rounded-xl border border-line bg-elev px-2.5 py-2 sm:px-3">
              <dt className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
                Last move
              </dt>
              <dd className="mt-0.5 truncate text-body">
                {game.moveHistory?.length ? <TimeAgo iso={game.updatedAt} /> : "Not yet"}
              </dd>
            </div>
            <div className="rounded-xl border border-line bg-elev px-2.5 py-2 sm:px-3">
              <dt className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
                Moves
              </dt>
              <dd className="mt-0.5 truncate text-body">
                {game.moveHistory?.length ?? game.board.filter(Boolean).length} of 9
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
              board={boardCells}
              disabled={!myTurn}
              highlightTurn={Boolean(myTurn)}
              thinking={aiThinking}
              winLine={finished ? winLine : null}
              celebrate={celebrate && finished}
              onMove={(i) => void move(i)}
            />
          </div>

          {finished && canRematch ? (
            <div className="mt-5 rounded-card border border-brand-400/40 bg-brand-500/10 px-4 py-4 sm:mt-6">
              <p className="font-mono text-2xs uppercase tracking-[0.14em] text-muted">
                Match finished
              </p>
              <p className="mt-1 font-display text-lg font-semibold tracking-tight">
                Ready for another round?
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <FlairButton
                  variant="primary"
                  className="min-h-11 flex-1 px-4! py-2.5! text-sm! sm:flex-none"
                  disabled={busy}
                  onClick={() => void startNewGame()}
                >
                  {busy ? "Starting…" : rematchLabel}
                </FlairButton>
                {game.mode === "ai_channel" ? (
                  <FlairButton
                    variant="ghost"
                    className="min-h-11 px-4! py-2.5! text-sm!"
                    disabled={busy}
                    onClick={() => void startNewGame("ai")}
                  >
                    Play vs AI
                  </FlairButton>
                ) : (
                  <FlairButton
                    href="/play/ai"
                    variant="ghost"
                    className="min-h-11 px-4! py-2.5! text-sm!"
                  >
                    Change difficulty
                  </FlairButton>
                )}
                {isPlayer ? <ShareGameButton key={game.id} gameId={game.id} /> : null}
              </div>
            </div>
          ) : null}

          {finished && !canRematch && isPlayer ? (
            <div className="mt-5 rounded-card border border-line bg-elev px-4 py-4 sm:mt-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-mono text-2xs uppercase tracking-[0.14em] text-muted">Saved to your record</p>
                  <p className="mt-1 font-display text-lg font-semibold tracking-tight">Play another round or share?</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {opponentPlayer ? (
                    <FlairButton
                      variant="primary"
                      className="min-h-11 px-4! py-2.5! text-sm!"
                      disabled={busy}
                      onClick={() => void challengeRematch(opponentPlayer.id)}
                    >
                      {busy ? "Sending…" : "Challenge rematch"}
                    </FlairButton>
                  ) : null}
                  <ShareGameButton key={game.id} gameId={game.id} />
                </div>
              </div>
              {rematchMsg ? (
                <p role="status" className="mt-3 text-sm text-signal">
                  {rematchMsg}
                </p>
              ) : null}
            </div>
          ) : null}

          <div className="mt-5 flex flex-wrap items-center gap-2 sm:mt-6">
            {game.mode === "ai" && !over ? (
              <>
                <button
                  type="button"
                  title="Undo"
                  aria-label="Undo"
                  disabled={!game.canUndo || busy || aiThinking}
                  onClick={() => void undo()}
                  className="inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-full border border-line bg-elev px-3 text-body transition enabled:hover:border-brand-400 enabled:hover:bg-surface disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <UndoIcon className="h-4 w-4" />
                  <span className="hidden text-sm sm:inline">Undo</span>
                </button>
                <button
                  type="button"
                  title="Redo"
                  aria-label="Redo"
                  disabled={!canRedo}
                  onClick={() => void redo()}
                  className="inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-full border border-line bg-elev px-3 text-body transition enabled:hover:border-brand-400 enabled:hover:bg-surface disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <RedoIcon className="h-4 w-4" />
                  <span className="hidden text-sm sm:inline">Redo</span>
                </button>
              </>
            ) : null}
            {!over && canRematch ? (
              <FlairButton
                variant="primary"
                className="min-h-11 flex-1 px-4! py-2.5! text-sm! sm:flex-none"
                disabled={busy || aiThinking}
                onClick={() => void startNewGame()}
              >
                {game.mode === "ai_channel" ? "New channel" : "New vs AI"}
              </FlairButton>
            ) : null}
            {!over && isPlayer && game.mode !== "ai" ? (
              <FlairButton
                variant="ghost"
                className="min-h-11 px-4! py-2.5! text-sm!"
                disabled={busy || aiThinking}
                onClick={() => void resignGame()}
              >
                {game.status === "waiting" || !hasMoves ? "Leave table" : "Resign"}
              </FlairButton>
            ) : null}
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
              <span className="text-2xs text-muted">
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
                maxLength={1000}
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
          <InlineAd pool={["responsive"]} className="mt-4" />
        </aside>
      </div>
    </div>
  );
}
