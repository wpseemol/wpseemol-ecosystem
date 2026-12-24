"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useAuth } from "@/components/AuthProvider";
import { FlairButton } from "@/components/FlairButton";
import { InlineAd } from "@/components/InlineAd";
import { UserAvatar } from "@/components/UserAvatar";
import { FirstTimeRulesDialog } from "@/components/sudoku/FirstTimeRulesDialog";
import { MonthlyWinnerHero } from "@/components/sudoku/MonthlyWinnerHero";
import { SudokuBoard } from "@/components/sudoku/SudokuBoard";
import { WinCelebration } from "@/components/sudoku/WinCelebration";
import {
  IconBolt,
  IconBulb,
  IconClock,
  IconEraser,
  IconFlag,
  IconHeart,
  IconPencil,
  IconRefresh,
  IconShield,
  IconTrophy,
  IconWarning,
} from "@/components/sudoku/icons";
import {
  ackSudokuRules,
  fetchArena,
  resignSudokuGame,
  sendSudokuMove,
  startSudokuGame,
  type ArenaPayload,
  type LeaderboardEntry,
  type PublicSudokuGame,
  type SudokuDifficulty,
} from "@/lib/api-client";
import { avatarSrc, displayName } from "@/lib/auth";

const DIFFICULTIES: { id: SudokuDifficulty; label: string; pts: string }[] = [
  { id: "easy", label: "Easy", pts: "100+ pts" },
  { id: "medium", label: "Medium", pts: "220+ pts" },
  { id: "hard", label: "Hard", pts: "400+ pts" },
];

const DEMO_PREVIEW =
  "530070000600195000098000060800060003400803001700020006060000280000419005000080079";

function formatClock(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function SudokuGame() {
  const { user, loading: authLoading } = useAuth();
  const [arena, setArena] = useState<ArenaPayload | null>(null);
  const [game, setGame] = useState<PublicSudokuGame | null>(null);
  const [difficulty, setDifficulty] = useState<SudokuDifficulty>("easy");
  const [selected, setSelected] = useState<number | null>(null);
  const [noteMode, setNoteMode] = useState(false);
  const [busy, setBusy] = useState(false);
  const [banner, setBanner] = useState<{
    tone: "ok" | "err" | "info";
    text: string;
  } | null>(null);
  const [flashWrong, setFlashWrong] = useState<number | null>(null);
  const [nowSec, setNowSec] = useState(() => Math.floor(Date.now() / 1000));
  const [rulesOpen, setRulesOpen] = useState(false);
  const [boardTab, setBoardTab] = useState<"monthly" | "yearly" | "champions">(
    "monthly",
  );
  const [celebrate, setCelebrate] = useState<PublicSudokuGame | null>(null);
  const playRef = useRef<HTMLElement>(null);
  const [dockVisible, setDockVisible] = useState(true);

  // Phone control dock only shows while the board is on screen.
  useEffect(() => {
    const el = playRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => setDockVisible(entry!.isIntersecting),
      { rootMargin: "0px 0px -35% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [user]);

  useEffect(() => {
    if (authLoading) return;
    let cancelled = false;
    (async () => {
      try {
        const data = await fetchArena();
        if (cancelled) return;
        setArena(data);
        setDifficulty(data.activeDifficulty);

        if (data.myStanding && !data.myStanding.rulesSeenAt) {
          setRulesOpen(true);
        }

        if (user) {
          if (data.activeGame) {
            setGame(data.activeGame);
            setDifficulty(data.activeGame.difficulty);
          } else {
            const started = await startSudokuGame({
              difficulty: data.activeDifficulty,
            });
            if (cancelled) return;
            setGame(started.game);
            setDifficulty(started.game.difficulty);
          }
        } else {
          setGame(null);
        }
      } catch (e) {
        if (cancelled) return;
        setBanner({
          tone: "err",
          text:
            e instanceof Error
              ? e.message
              : "Could not load Sudoku Playground.",
        });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [authLoading, user]);

  // Pure interval clock so we never call setState synchronously inside an effect body
  useEffect(() => {
    if (!game || game.status !== "active") return;
    const id = window.setInterval(() => {
      setNowSec(Math.floor(Date.now() / 1000));
    }, 1000);
    return () => window.clearInterval(id);
  }, [game]);

  const startFresh = useCallback(
    async (diff: SudokuDifficulty, forceResign = false) => {
      if (!user) return;
      setBusy(true);
      setBanner(null);
      setSelected(null);
      try {
        if (forceResign && game && game.status === "active") {
          await resignSudokuGame(game.id).catch(() => null);
        }
        const { game: g } = await startSudokuGame({ difficulty: diff });
        setGame(g);
        setDifficulty(g.difficulty);
        setNowSec(Math.floor(Date.now() / 1000));
      } catch (e) {
        setBanner({
          tone: "err",
          text: e instanceof Error ? e.message : "Failed to start puzzle.",
        });
      } finally {
        setBusy(false);
      }
    },
    [user, game],
  );

  const act = useCallback(
    async (move: {
      cellIndex: number;
      value?: number;
      notesMode?: boolean;
      notes?: number[];
      hint?: boolean;
    }) => {
      if (!game || game.status !== "active" || busy) return;
      setBusy(true);
      try {
        const res = await sendSudokuMove(game.id, move);
        setGame(res.game);

        if (res.incorrect || res.disqualified) {
          setFlashWrong(move.cellIndex);
          window.setTimeout(() => setFlashWrong(null), 650);
        }

        if (res.disqualified || res.game.status === "disqualified") {
          setBanner({
            tone: "err",
            text:
              res.game.message ||
              "Disqualified — 3 mistakes reached! Zero Championship points awarded for this board.",
          });
          const refreshed = await fetchArena();
          setArena(refreshed);
        } else if (res.game.status === "solved") {
          setBanner(null);
          setSelected(null);
          setCelebrate(res.game);
          const refreshed = await fetchArena();
          setArena(refreshed);
        } else if (res.game.message) {
          setBanner({
            tone: res.incorrect ? "err" : "info",
            text: res.game.message,
          });
        }
      } catch (e) {
        setBanner({
          tone: "err",
          text: e instanceof Error ? e.message : "Move failed.",
        });
      } finally {
        setBusy(false);
      }
    },
    [game, busy],
  );

  const toggleNoteOrPlace = useCallback(
    (cellIndex: number, digit: number) => {
      if (!game || game.status !== "active") return;
      if (noteMode) {
        const cur = game.notesGrid[cellIndex] ?? [];
        const next = cur.includes(digit)
          ? cur.filter((x) => x !== digit)
          : [...cur, digit].sort((a, b) => a - b);
        void act({ cellIndex, notesMode: true, notes: next });
      } else {
        void act({ cellIndex, value: digit });
      }
    },
    [game, noteMode, act],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!game || game.status !== "active" || rulesOpen) return;
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (e.key === "n" || e.key === "N") {
        setNoteMode((v) => !v);
        return;
      }
      if (selected == null) return;
      if (e.key >= "1" && e.key <= "9") {
        toggleNoteOrPlace(selected, Number(e.key));
      } else if (e.key === "Backspace" || e.key === "Delete" || e.key === "0") {
        void act({ cellIndex: selected, value: 0 });
      } else if (e.key === "ArrowUp" && selected >= 9) {
        setSelected(selected - 9);
      } else if (e.key === "ArrowDown" && selected < 72) {
        setSelected(selected + 9);
      } else if (e.key === "ArrowLeft" && selected % 9 > 0) {
        setSelected(selected - 1);
      } else if (e.key === "ArrowRight" && selected % 9 < 8) {
        setSelected(selected + 1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [game, selected, toggleNoteOrPlace, act, rulesOpen]);

  const handleAckRules = async () => {
    if (user) {
      await ackSudokuRules().catch(() => null);
      setArena((prev) =>
        prev && prev.myStanding
          ? {
              ...prev,
              myStanding: {
                ...prev.myStanding,
                rulesSeenAt: new Date().toISOString(),
              },
            }
          : prev,
      );
    }
  };

  const locked = !game || game.status !== "active";
  const elapsedSeconds = game
    ? game.status === "active"
      ? Math.max(
          game.durationSec,
          Math.floor(nowSec - new Date(game.startedAt).getTime() / 1000),
        )
      : game.durationSec
    : 0;

  const digitCounts = Array.from({ length: 10 }, () => 0);
  if (game) {
    for (const ch of game.currentGrid) digitCounts[Number(ch)]!++;
  }

  const isFirstTimePlayer = Boolean(
    user && arena?.myStanding && !arena.myStanding.rulesSeenAt,
  );
  const eligibleAward = arena?.eligibleWinnerAward ?? null;
  const rewardModeRaw = arena?.rewardProgram.currentMode;
  const rewardMode: "winner_ad" | "prize_bond" | "cash_prize" =
    rewardModeRaw === "prize_bond" || rewardModeRaw === "cash_prize"
      ? rewardModeRaw
      : "winner_ad";

  return (
    <div className="shell flex flex-col gap-5 py-4 sm:gap-8 sm:py-10">
      {arena ? (
        <MonthlyWinnerHero
          arena={arena}
          onOpenRules={() => setRulesOpen(true)}
        />
      ) : (
        <div className="h-44 animate-pulse rounded-2xl border border-line bg-elev" />
      )}

      {eligibleAward ? (
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-brand/45 bg-brand/10 p-4 sm:p-5">
          <div>
            <p className="font-mono text-2xs font-semibold tracking-wider text-brand-ink uppercase">
              Champion Reward Unlocked · {eligibleAward.periodKey}
            </p>
            <h2 className="mt-1 font-display text-lg font-bold text-body">
              You won a 30-Day Free Winner Ad across the wpseemol ecosystem!
            </h2>
            <p className="mt-0.5 text-sm text-body/80">
              Publish or update your custom ad card so players on Locate,
              Tic-Tac-Toe, and Social see your brand or link.
            </p>
          </div>
          <FlairButton
            href="/account?tab=winner-ad"
            variant="primary"
            className="px-5! py-2.5! text-sm!"
          >
            Manage Winner Ad
          </FlairButton>
        </section>
      ) : null}

      {banner ? (
        <div
          role={banner.tone === "err" ? "alert" : "status"}
          className={`flex flex-wrap max-lg:order-first items-center justify-between gap-3 rounded-2xl border px-4 py-3.5 text-sm font-medium ${
            banner.tone === "err"
              ? "border-danger/45 bg-danger/10 text-danger"
              : banner.tone === "ok"
                ? "border-signal/45 bg-signal/15 text-body"
                : "border-brand/40 bg-brand/10 text-body"
          }`}
        >
          <span>{banner.text}</span>
          {user && game && game.status !== "active" ? (
            <FlairButton
              type="button"
              variant="primary"
              className="px-4! py-2! text-xs!"
              onClick={() => {
                if (game.nextGame) {
                  setGame(game.nextGame);
                  setDifficulty(game.nextGame.difficulty);
                  setBanner(null);
                  setSelected(null);
                } else {
                  void startFresh(difficulty, false);
                }
              }}
            >
              {game.nextGame
                ? `Continue to ${game.nextGame.difficulty} board`
                : `Play next ${difficulty} board`}
            </FlairButton>
          ) : null}
        </div>
      ) : null}

      {user ? (
        <section
          ref={playRef}
          className="grid gap-5 max-lg:order-first lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start lg:gap-6"
        >
          <div>
            <div className="mb-3 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
              <div
                role="tablist"
                aria-label="Difficulty"
                className="grid grid-cols-3 gap-1 rounded-2xl border border-line bg-elev p-1 sm:inline-grid"
              >
                {DIFFICULTIES.map((d) => {
                  const on = difficulty === d.id;
                  return (
                    <button
                      key={d.id}
                      type="button"
                      role="tab"
                      aria-selected={on}
                      disabled={busy}
                      onClick={() => void startFresh(d.id, false)}
                      className={`flex flex-col items-center rounded-xl px-3 py-1.5 transition active:scale-95 sm:px-4 ${
                        on
                          ? "bg-brand text-white shadow-md shadow-brand/30"
                          : "text-muted hover:text-body"
                      }`}
                    >
                      <span className="font-display text-sm font-bold">{d.label}</span>
                      <span
                        className={`font-mono text-[10px] ${on ? "text-white/80" : "text-muted"}`}
                      >
                        {d.pts}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center justify-between gap-2 font-mono text-xs sm:justify-end sm:gap-3">
                {game ? (
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-2xs font-semibold uppercase ${
                      game.status === "disqualified"
                        ? "bg-danger/15 text-danger"
                        : game.ranked
                          ? "bg-brand/15 text-brand-ink"
                          : "border border-line bg-surface text-muted"
                    }`}
                  >
                    {game.status === "disqualified" ? (
                      <IconWarning className="size-3.5" />
                    ) : game.ranked ? (
                      <IconBolt className="size-3.5" />
                    ) : (
                      <IconFlag className="size-3.5" />
                    )}
                    {game.status === "disqualified"
                      ? "Disqualified"
                      : game.ranked
                        ? "Ranked"
                        : "Practice"}
                  </span>
                ) : (
                  <span />
                )}
                <span className="flex items-center gap-3">
                  <span
                    className="flex items-center gap-0.5"
                    aria-label={`Mistakes ${game?.mistakes ?? 0} of 3`}
                    title="Lives left — 3 mistakes disqualify the board"
                  >
                    {[0, 1, 2].map((m) => (
                      <IconHeart
                        key={m}
                        filled={m >= (game?.mistakes ?? 0)}
                        className={`size-4.5 transition-colors ${
                          m >= (game?.mistakes ?? 0) ? "text-danger" : "text-line"
                        }`}
                      />
                    ))}
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-elev px-2.5 py-1 text-body tabular-nums">
                    <IconClock className="size-3.5 text-muted" />
                    {formatClock(elapsedSeconds)}
                  </span>
                </span>
              </div>
            </div>

            {game ? (
              <div className="relative -mx-2 sm:mx-0">
                <SudokuBoard
                  initialGrid={game.initialGrid}
                  currentGrid={game.currentGrid}
                  notesGrid={game.notesGrid}
                  selected={selected}
                  locked={locked}
                  flashWrong={flashWrong}
                  onSelect={setSelected}
                />

                {game.status === "disqualified" ? (
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-danger/45 bg-danger/10 p-4">
                    <div>
                      <p className="font-display text-base font-bold text-danger">
                        Run Disqualified (3/3 Mistakes)
                      </p>
                      <p className="text-xs text-body/80">
                        Championship rules disqualify any board with 3 wrong
                        numbers. Start a fresh verified board to keep climbing!
                      </p>
                    </div>
                    <FlairButton
                      type="button"
                      variant="primary"
                      className="px-4! py-2! text-xs!"
                      onClick={() => void startFresh(difficulty, false)}
                    >
                      New {difficulty} board
                    </FlairButton>
                  </div>
                ) : null}
              </div>
            ) : (
              <div className="mx-auto aspect-square w-full max-w-130 animate-pulse rounded-xl border border-line bg-surface" />
            )}

            {game ? (
              <>
                <div aria-hidden className="h-34 lg:hidden" />
                <div
                  className={`play-dock fixed inset-x-0 z-30 border-t border-line px-3 pt-2.5 pb-2 shadow-[0_-12px_30px_-18px_rgb(0_0_0/0.45)] transition-transform duration-300 lg:hidden ${
                    dockVisible ? "translate-y-0" : "pointer-events-none translate-y-[200%]"
                  }`}
                >
                  <div className="mx-auto max-w-lg">
                    <div className="grid grid-cols-9 gap-1">
                      {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => {
                        const done = digitCounts[d]! >= 9;
                        return (
                          <button
                            key={d}
                            type="button"
                            disabled={locked || selected == null || busy || (done && !noteMode)}
                            onClick={() =>
                              selected != null && toggleNoteOrPlace(selected, d)
                            }
                            className={`relative flex h-13 touch-manipulation flex-col items-center justify-center rounded-xl font-display text-2xl leading-none font-bold transition active:scale-90 disabled:opacity-55 ${
                              noteMode
                                ? "border border-brand/40 bg-brand/10 text-brand-ink"
                                : "bg-surface text-body"
                            }`}
                          >
                            {d}
                            <span className="mt-0.5 font-mono text-[9px] font-medium text-muted">
                              {done ? "✓" : 9 - digitCounts[d]!}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                    <div className="mt-2 grid grid-cols-4 gap-1.5">
                      <DockAction
                        label={noteMode ? "Notes on" : "Notes"}
                        active={noteMode}
                        onClick={() => setNoteMode((v) => !v)}
                      >
                        <IconPencil className="size-5" />
                      </DockAction>
                      <DockAction
                        label="Erase"
                        disabled={locked || selected == null || busy}
                        onClick={() =>
                          selected != null && void act({ cellIndex: selected, value: 0 })
                        }
                      >
                        <IconEraser className="size-5" />
                      </DockAction>
                      <DockAction
                        label="Hint · 0pt"
                        disabled={locked || selected == null || busy}
                        onClick={() =>
                          selected != null && void act({ cellIndex: selected, hint: true })
                        }
                      >
                        <IconBulb className="size-5" />
                      </DockAction>
                      <DockAction
                        label="New"
                        disabled={busy}
                        onClick={() => void startFresh(difficulty, true)}
                      >
                        <IconRefresh className="size-5" />
                      </DockAction>
                    </div>
                  </div>
                </div>
              </>
            ) : null}
          </div>

          <aside className="flex flex-col gap-4 rounded-2xl border border-line bg-elev p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="font-mono text-2xs tracking-[0.14em] text-muted uppercase">
                <span className="hidden lg:inline">Controls</span>
                <span className="lg:hidden">Your run</span>
              </p>
              <button
                type="button"
                onClick={() => setRulesOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 py-1 font-mono text-2xs font-semibold text-brand-ink hover:border-brand/50"
              >
                <IconShield className="size-3.5" />
                Rules &amp; Scoring
              </button>
            </div>

            <div className="hidden grid-cols-3 gap-2 lg:grid">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => (
                <button
                  key={d}
                  type="button"
                  disabled={
                    locked ||
                    selected == null ||
                    busy ||
                    (digitCounts[d]! >= 9 && !noteMode)
                  }
                  onClick={() =>
                    selected != null && toggleNoteOrPlace(selected, d)
                  }
                  className="relative h-12 rounded-xl border border-line bg-surface font-display text-xl font-bold text-body transition hover:border-brand hover:text-brand-ink disabled:opacity-40"
                >
                  {d}
                  <span className="absolute top-1 right-1.5 font-mono text-[9px] font-medium text-muted">
                    {digitCounts[d]! >= 9 ? "✓" : 9 - digitCounts[d]!}
                  </span>
                </button>
              ))}
            </div>

            <div className="hidden grid-cols-3 gap-2 text-xs font-semibold lg:grid">
              <button
                type="button"
                onClick={() => setNoteMode((v) => !v)}
                className={`inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border transition ${
                  noteMode
                    ? "border-brand bg-brand text-white"
                    : "border-line bg-surface text-body hover:border-brand/50"
                }`}
              >
                <IconPencil className="size-4" />
                Notes {noteMode ? "ON" : "OFF"}
              </button>
              <button
                type="button"
                disabled={locked || selected == null || busy}
                onClick={() =>
                  selected != null &&
                  void act({ cellIndex: selected, value: 0 })
                }
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-line bg-surface text-body transition hover:border-brand/50 disabled:opacity-40"
              >
                <IconEraser className="size-4" />
                Erase
              </button>
              <button
                type="button"
                disabled={locked || selected == null || busy}
                title="Hint switches this board to Unranked Practice (0 pts)"
                onClick={() =>
                  selected != null &&
                  void act({ cellIndex: selected, hint: true })
                }
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-line bg-surface text-body transition hover:border-brand/50 disabled:opacity-40"
              >
                <IconBulb className="size-4" />
                Hint
              </button>
            </div>

            <FlairButton
              type="button"
              variant="stroke"
              disabled={busy}
              onClick={() => void startFresh(difficulty, true)}
              className="w-full py-2.5! text-xs! max-lg:hidden!"
            >
              {game && game.status === "active"
                ? `Resign & deal new ${difficulty} board`
                : `Deal new ${difficulty} board`}
            </FlairButton>

            {arena?.myStanding ? (
              <div className="rounded-xl border border-line bg-surface p-3.5 text-xs">
                <p className="font-mono text-2xs tracking-wider text-brand-ink uppercase">
                  Your Live Standing
                </p>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <div>
                    <p className="text-muted">Month ({arena.monthKey})</p>
                    <p className="mt-0.5 font-display text-base font-bold text-body">
                      {arena.myStanding.monthRank
                        ? `#${arena.myStanding.monthRank}`
                        : "Unranked"}{" "}
                      <span className="font-mono text-xs font-normal text-brand-ink">
                        ({arena.myStanding.monthPoints} pts)
                      </span>
                    </p>
                  </div>
                  <div>
                    <p className="text-muted">Year ({arena.yearKey})</p>
                    <p className="mt-0.5 font-display text-base font-bold text-body">
                      {arena.myStanding.yearRank
                        ? `#${arena.myStanding.yearRank}`
                        : "Unranked"}{" "}
                      <span className="font-mono text-xs font-normal text-brand-ink">
                        ({arena.myStanding.yearPoints} pts)
                      </span>
                    </p>
                  </div>
                </div>
                <p className="mt-2 text-2xs text-muted">
                  Disqualifications this month:{" "}
                  <strong className="text-body">
                    {arena.myStanding.monthDisqualified}
                  </strong>
                </p>
              </div>
            ) : null}

            <p className="hidden text-xs leading-relaxed text-muted lg:block">
              Keyboard: 1–9 place · N notes · Backspace erase · Arrows move. 3
              mistakes disqualify the board.
            </p>
          </aside>
        </section>
      ) : (
        <section className="grid gap-6 rounded-2xl border border-line bg-elev p-5 sm:p-8 lg:grid-cols-[1fr_1.05fr] lg:items-center">
          <div>
            <span className="rounded-full bg-brand/15 px-3 py-1 font-mono text-2xs font-semibold tracking-wider text-brand-ink uppercase">
              Server-Authenticated Championship
            </span>
            <h2 className="mt-3 font-display text-2xl font-extrabold text-body sm:text-3xl">
              Sign in with Google to play ranked Sudoku
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-muted sm:text-base">
              Every puzzle, move, mistake counter, and Championship score is
              stored on our shared{" "}
              <code className="font-mono text-xs text-body">backend-api</code>{" "}
              account — the same login used across wpseemol, Locate, and
              Tic-Tac-Toe.
            </p>
            <ul className="mt-4 space-y-2 text-sm text-body/85">
              <li>• Verified Easy, Medium &amp; Hard server puzzle tables</li>
              <li>• 3 mistakes = immediate Disqualification (fair-play guard)</li>
              <li>
                • Monthly #1 wins a 30-day Free Winner Ad across ecosystem sites
              </li>
            </ul>
            <div className="mt-6 flex flex-wrap gap-3">
              <FlairButton href="/login?next=%2Fplay" variant="primary">
                Sign in &amp; Play Ranked
              </FlairButton>
              <FlairButton
                type="button"
                variant="stroke"
                onClick={() => setRulesOpen(true)}
              >
                Read Rules &amp; Scoring
              </FlairButton>
            </div>
          </div>

          <div className="pointer-events-none opacity-85">
            <SudokuBoard
              initialGrid={DEMO_PREVIEW}
              currentGrid={DEMO_PREVIEW}
              notesGrid={Array.from({ length: 81 }, () => [])}
              selected={40}
              locked
              flashWrong={null}
              onSelect={() => {}}
            />
          </div>
        </section>
      )}

      <InlineAd pool={["banner", "responsive"]} />

      <section className="rounded-2xl border border-line bg-elev p-4 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line pb-4">
          <div className="flex items-center gap-3">
            <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-linear-to-br from-brand-400 to-brand-700 text-white shadow-lg shadow-brand/30">
              <IconTrophy className="size-5.5" />
            </span>
            <div>
              <p className="font-mono text-2xs tracking-widest text-brand-ink uppercase">
                Playground Standings
              </p>
              <h2 className="mt-0.5 font-display text-lg font-bold text-body sm:text-2xl">
                Monthly &amp; Yearly Championship
              </h2>
            </div>
          </div>

          <div className="-mx-4 flex gap-2 overflow-x-auto px-4 scrollbar-none sm:mx-0 sm:flex-wrap sm:px-0">
            {(
              [
                ["monthly", `Month (${arena?.monthKey ?? "Current"})`],
                ["yearly", `Year (${arena?.yearKey ?? "Current"})`],
                ["champions", "Declared Winners"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setBoardTab(id)}
                className={`shrink-0 rounded-full px-3.5 py-1.5 font-mono text-2xs font-semibold tracking-wider uppercase transition ${
                  boardTab === id
                    ? "bg-brand text-white"
                    : "border border-line bg-surface text-muted hover:text-body"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {boardTab === "monthly" ? (
          <LeaderboardList
            rows={arena?.monthlyLeaderboard ?? []}
            emptyText="No ranked solves recorded this month yet — solve one verified board under 3 mistakes to claim #1!"
          />
        ) : boardTab === "yearly" ? (
          <LeaderboardList
            rows={arena?.yearlyLeaderboard ?? []}
            emptyText="No ranked solves recorded this year yet — start the Yearly Championship race!"
          />
        ) : (
          <div className="mt-4">
            {!arena || arena.declaredAwards.length === 0 ? (
              <p className="rounded-xl border border-dashed border-line bg-surface p-6 text-center text-sm text-muted">
                Completed Monthly &amp; Yearly Champions are automatically
                crowned and archived here on the 1st of each new period.
              </p>
            ) : (
              <ul className="grid gap-3 sm:grid-cols-2">
                {arena.declaredAwards.map((c) => (
                  <li
                    key={c.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-line bg-surface p-4"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <UserAvatar
                        src={avatarSrc(c.winner)}
                        name={displayName(c.winner)}
                        size={44}
                      />
                      <div className="min-w-0">
                        <span className="rounded-full bg-brand/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-brand-ink uppercase">
                          {c.periodType === "year"
                            ? `${c.periodKey} Yearly Winner`
                            : `${c.periodKey} Monthly Winner`}
                        </span>
                        <Link
                          href={`/profile/${c.winner.id}`}
                          className="mt-1 block truncate font-display text-base font-bold text-body hover:text-brand-ink"
                        >
                          {displayName(c.winner)}
                        </Link>
                      </div>
                    </div>
                    <div className="text-right font-mono text-xs">
                      <p className="font-bold text-brand-ink">
                        {c.totalPoints.toLocaleString()} pts
                      </p>
                      <p className="text-muted">{c.solvesCount} solved</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </section>

      <WinCelebration
        game={celebrate}
        monthRank={arena?.myStanding?.monthRank ?? null}
        monthPoints={arena?.myStanding?.monthPoints ?? null}
        onClose={() => setCelebrate(null)}
        onNext={() => {
          const solved = celebrate;
          setCelebrate(null);
          if (solved?.nextGame) {
            setGame(solved.nextGame);
            setDifficulty(solved.nextGame.difficulty);
            setSelected(null);
            setBanner(null);
          } else {
            void startFresh(difficulty, false);
          }
        }}
      />

      <FirstTimeRulesDialog
        open={rulesOpen}
        onOpenChange={setRulesOpen}
        isFirstTime={isFirstTimePlayer}
        rewardMode={rewardMode}
        onAcknowledge={handleAckRules}
      />
    </div>
  );
}

function DockAction({
  label,
  active,
  disabled,
  onClick,
  children,
}: {
  label: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      aria-pressed={active}
      className={`flex h-12 touch-manipulation flex-col items-center justify-center gap-0.5 rounded-xl text-[10px] font-semibold transition active:scale-95 disabled:opacity-35 ${
        active ? "bg-brand text-white shadow-md shadow-brand/30" : "text-body"
      }`}
    >
      {children}
      {label}
    </button>
  );
}

function LeaderboardList({
  rows,
  emptyText,
}: {
  rows: LeaderboardEntry[];
  emptyText: string;
}) {
  if (rows.length === 0) {
    return (
      <p className="mt-4 rounded-xl border border-dashed border-line bg-surface p-6 text-center text-sm text-muted">
        {emptyText}
      </p>
    );
  }

  return (
    <>
    <ul className="mt-4 grid gap-2 sm:hidden">
      {rows.map((r) => (
        <li key={r.player.id}>
          <Link
            href={`/profile/${r.player.id}`}
            className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-3 active:scale-[0.99]"
          >
            <span
              className={`grid size-8 shrink-0 place-items-center rounded-full font-mono text-xs font-bold ${
                r.rank === 1
                  ? "bg-linear-to-br from-brand-400 to-brand-700 text-white"
                  : "bg-elev text-brand-ink"
              }`}
            >
              {r.rank}
            </span>
            <UserAvatar src={avatarSrc(r.player)} name={displayName(r.player)} size={36} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold text-body">
                {displayName(r.player)}
              </span>
              <span className="block font-mono text-2xs text-muted">
                {r.solvesCount} solved · {r.hardSolvesCount} hard ·{" "}
                {formatClock(r.totalDurationSec)}
              </span>
            </span>
            <span className="text-right font-mono text-sm font-bold text-brand-ink">
              {r.totalPoints.toLocaleString()}
              <span className="block text-[10px] font-normal text-muted">pts</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
    <div className="mt-4 hidden overflow-x-auto sm:block">
      <table className="w-full min-w-140 text-left text-sm">
        <thead>
          <tr className="border-b border-line font-mono text-2xs tracking-wider text-muted uppercase">
            <th className="py-2.5 pr-3">Rank</th>
            <th className="py-2.5 pr-3">Player</th>
            <th className="py-2.5 pr-3">Points</th>
            <th className="py-2.5 pr-3">Solved</th>
            <th className="py-2.5 pr-3">Hard Solves</th>
            <th className="py-2.5 pr-3">Disqualified</th>
            <th className="py-2.5 text-right">Total Time</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((r) => (
            <tr key={r.player.id} className="hover:bg-surface/60">
              <td className="py-3 pr-3 font-mono font-bold text-brand-ink">
                #{r.rank}
              </td>
              <td className="py-3 pr-3">
                <Link
                  href={`/profile/${r.player.id}`}
                  className="flex items-center gap-2.5 font-semibold text-body hover:text-brand-ink"
                >
                  <UserAvatar
                    src={avatarSrc(r.player)}
                    name={displayName(r.player)}
                    size={30}
                  />
                  <span className="truncate">{displayName(r.player)}</span>
                </Link>
              </td>
              <td className="py-3 pr-3 font-mono font-bold text-body">
                {r.totalPoints.toLocaleString()}
              </td>
              <td className="py-3 pr-3 font-mono text-xs text-body">
                {r.solvesCount}
              </td>
              <td className="py-3 pr-3 font-mono text-xs text-brand-ink">
                {r.hardSolvesCount}
              </td>
              <td className="py-3 pr-3 font-mono text-xs text-danger">
                {r.disqualifiedCount}
              </td>
              <td className="py-3 text-right font-mono text-xs text-muted">
                {formatClock(r.totalDurationSec)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
    </>
  );
}
