"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  fetchHome,
  postMove,
  startGame,
  type HomePayload,
} from "@/lib/api-client";
import type { PublicSession } from "@/lib/game-service";
import type { Difficulty, NotesGrid } from "@/lib/sudoku/types";
import { emptyNotes } from "@/lib/sudoku/types";
import { useTheme } from "@/components/ThemeProvider";
import { GameControls } from "./GameControls";
import { MonthlyWinnerHero } from "./MonthlyWinnerHero";
import { NumberPad } from "./NumberPad";
import { SudokuBoard } from "./SudokuBoard";

type HistoryEntry = {
  currentGrid: string;
  notesGrid: NotesGrid;
};

function formatTime(sec: number) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function SudokuGame() {
  const { theme, toggleTheme } = useTheme();
  const [home, setHome] = useState<HomePayload | null>(null);
  const [session, setSession] = useState<PublicSession | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [notesMode, setNotesMode] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [flashWrong, setFlashWrong] = useState<number | null>(null);
  const [pickDiff, setPickDiff] = useState<Difficulty>("MEDIUM");
  const historyRef = useRef<HistoryEntry[]>([]);
  const tickRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const locked = session?.status === "DESTROYED" || session?.status === "SOLVED";

  const load = useCallback(async () => {
    const data = await fetchHome();
    setHome(data);
    if (data.activeSession) {
      setSession(data.activeSession);
      setElapsed(data.activeSession.elapsedSeconds);
      setPickDiff(data.activeSession.difficulty);
    }
    if (data.activeDifficulty) setPickDiff(data.activeDifficulty);
  }, []);

  useEffect(() => {
    void load().catch((e) => setMessage(e instanceof Error ? e.message : "Load failed"));
  }, [load]);

  useEffect(() => {
    if (tickRef.current) clearInterval(tickRef.current);
    if (!session || session.status !== "ACTIVE") return;
    tickRef.current = setInterval(() => setElapsed((e) => e + 1), 1000);
    return () => {
      if (tickRef.current) clearInterval(tickRef.current);
    };
  }, [session?.id, session?.status]);

  const pushHistory = () => {
    if (!session) return;
    historyRef.current.push({
      currentGrid: session.currentGrid,
      notesGrid: session.notesGrid.map((n) => [...n]),
    });
    if (historyRef.current.length > 80) historyRef.current.shift();
  };

  const begin = async (difficulty?: Difficulty, usePriority = false) => {
    setBusy(true);
    setMessage(null);
    historyRef.current = [];
    try {
      const { session: next } = await startGame({
        difficulty: usePriority ? undefined : difficulty ?? pickDiff,
        useMonthlyPriority: usePriority,
      });
      setSession(next);
      setElapsed(0);
      setSelected(null);
      setNotesMode(false);
      setPickDiff(next.difficulty);
      await load();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Could not start");
    } finally {
      setBusy(false);
    }
  };

  const applyLocalOptimistic = (
    next: PublicSession,
    opts?: { incorrect?: boolean; cell?: number },
  ) => {
    setSession(next);
    if (next.message) setMessage(next.message);
    if (opts?.incorrect && opts.cell != null) {
      setFlashWrong(opts.cell);
      window.setTimeout(() => setFlashWrong(null), 450);
    }
    if (next.status === "SOLVED" && next.nextSession) {
      window.setTimeout(() => {
        setSession(next.nextSession!);
        setElapsed(0);
        setSelected(null);
        historyRef.current = [];
        setMessage(
          next.isFirstSolveClaim
            ? "First-solver claimed! Harder puzzle loaded."
            : "Solved! Harder puzzle loaded.",
        );
        void load();
      }, 900);
    }
  };

  const sendMove = async (payload: {
    cellIndex: number;
    value: number;
    notesMode?: boolean;
    notes?: number[];
  }) => {
    if (!session || session.status !== "ACTIVE" || busy) return;
    setBusy(true);
    try {
      pushHistory();
      const res = await postMove(session.id, {
        ...payload,
        elapsedSeconds: elapsed,
      });
      applyLocalOptimistic(res.session, {
        incorrect: res.incorrect,
        cell: payload.cellIndex,
      });
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Move failed");
      // reload authoritative
      void load();
    } finally {
      setBusy(false);
    }
  };

  const onDigit = (n: number) => {
    if (selected == null || !session || locked) return;
    if (session.initialGrid[selected] !== "0") return;

    if (notesMode) {
      const cur = new Set(session.notesGrid[selected] ?? []);
      if (cur.has(n)) cur.delete(n);
      else cur.add(n);
      void sendMove({
        cellIndex: selected,
        value: 0,
        notesMode: true,
        notes: [...cur].sort((a, b) => a - b),
      });
      return;
    }
    void sendMove({ cellIndex: selected, value: n });
  };

  const onErase = () => {
    if (selected == null || !session || locked) return;
    if (session.initialGrid[selected] !== "0") return;
    void sendMove({ cellIndex: selected, value: 0 });
  };

  const onUndo = () => {
    const prev = historyRef.current.pop();
    if (!prev || !session || locked) return;
    // Client-only undo of last local optimistic — re-sync via clear+reapply not available;
    // restore visually then server will catch up on next move. For authority, send current as notes-clear noop.
    setSession({
      ...session,
      currentGrid: prev.currentGrid,
      notesGrid: prev.notesGrid,
    });
  };

  const onHint = () => {
    if (!session || locked || selected == null) return;
    if (session.initialGrid[selected] !== "0") return;
    if (session.currentGrid[selected] !== "0") return;
    void (async () => {
      setBusy(true);
      try {
        pushHistory();
        const res = await postMove(session.id, {
          cellIndex: selected,
          hint: true,
          elapsedSeconds: elapsed,
        });
        applyLocalOptimistic(res.session);
        setMessage("Hint placed");
      } catch (e) {
        setMessage(e instanceof Error ? e.message : "Hint failed");
      } finally {
        setBusy(false);
      }
    })();
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!session || locked) return;
      if (e.key >= "1" && e.key <= "9") {
        e.preventDefault();
        onDigit(Number(e.key));
      } else if (e.key === "Backspace" || e.key === "Delete" || e.key === "0") {
        e.preventDefault();
        onErase();
      } else if (e.key === "n" || e.key === "N") {
        setNotesMode((v) => !v);
      } else if (e.key.startsWith("Arrow") && selected != null) {
        e.preventDefault();
        const r = Math.floor(selected / 9);
        const c = selected % 9;
        let nr = r;
        let nc = c;
        if (e.key === "ArrowUp") nr = Math.max(0, r - 1);
        if (e.key === "ArrowDown") nr = Math.min(8, r + 1);
        if (e.key === "ArrowLeft") nc = Math.max(0, c - 1);
        if (e.key === "ArrowRight") nc = Math.min(8, c + 1);
        setSelected(nr * 9 + nc);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session, selected, notesMode, locked, busy, elapsed]);

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <Link href="/" className="font-mono text-sm font-semibold text-brand-ink">
            › _sudoku
          </Link>
          <a
            href={(
              process.env.NEXT_PUBLIC_WPSEEMOL_URL || "https://www.wpseemol.site"
            ).replace(/\/+$/, "")}
            className="font-mono text-xs text-muted hover:text-brand-ink"
          >
            wpseemol
          </a>
          <a
            href={`${(
              process.env.NEXT_PUBLIC_WPSEEMOL_URL || "https://www.wpseemol.site"
            ).replace(/\/+$/, "")}/tools`}
            className="font-mono text-xs text-muted hover:text-brand-ink"
          >
            tools
          </a>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            className="rounded-full border border-line px-3 py-1.5 text-xs text-muted hover:text-body"
          >
            {theme === "dark" ? "Light" : "Dark"}
          </button>
          {home?.me ? (
            <Link
              href={`/profile/${home.me.id}`}
              className="rounded-full border border-line px-3 py-1.5 text-xs font-semibold text-body hover:border-brand"
            >
              {home.me.displayName}
            </Link>
          ) : null}
        </div>
      </header>

      {home ? (
        <MonthlyWinnerHero
          monthKey={home.monthKey}
          activeDifficulty={home.activeDifficulty}
          priorityOrder={home.priorityOrder}
          winner={home.monthlyWinner}
        />
      ) : (
        <div className="h-40 animate-pulse rounded-2xl bg-surface" />
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_280px] lg:items-start">
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-brand/15 px-3 py-1 font-mono text-[10px] font-semibold tracking-[0.12em] text-brand-ink uppercase">
                {session?.difficulty ?? pickDiff}
              </span>
              <span
                className={`font-mono text-sm font-semibold ${
                  (session?.mistakes ?? 0) >= 2 ? "text-danger" : "text-muted"
                }`}
              >
                Mistakes {session?.mistakes ?? 0}/{session?.maxMistakes ?? 3}
              </span>
            </div>
            <div className="font-mono text-lg font-semibold tabular-nums text-body">
              {formatTime(elapsed)}
            </div>
          </div>

          {session ? (
            <SudokuBoard
              initialGrid={session.initialGrid}
              currentGrid={session.currentGrid}
              notesGrid={session.notesGrid?.length === 81 ? session.notesGrid : emptyNotes()}
              selected={selected}
              locked={!!locked}
              flashWrong={flashWrong}
              onSelect={setSelected}
            />
          ) : (
            <div className="mx-auto aspect-square w-full max-w-[520px] animate-pulse rounded-xl bg-surface" />
          )}

          {session?.status === "DESTROYED" ? (
            <div className="rounded-xl border border-danger/40 bg-danger/10 p-4 text-center">
              <p className="font-display text-lg font-bold text-danger">
                Game Over — 3 Mistakes Reached
              </p>
              <p className="mt-1 text-sm text-muted">
                This run is destroyed. Start a new game to continue.
              </p>
            </div>
          ) : null}

          {message ? (
            <p className="text-center text-sm text-brand-ink">{message}</p>
          ) : null}
        </div>

        <aside className="flex flex-col gap-4 rounded-2xl border border-line bg-elev p-4">
          <div className="flex flex-wrap gap-1.5">
            {(["EASY", "MEDIUM", "HARD"] as Difficulty[]).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setPickDiff(d)}
                className={`rounded-full px-3 py-1 text-xs font-semibold ${
                  pickDiff === d
                    ? "bg-brand text-white"
                    : "border border-line text-muted"
                }`}
              >
                {d}
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={() => void begin(pickDiff, false)}
            className="w-full rounded-full bg-brand py-2.5 text-sm font-semibold text-white hover:bg-brand-600 disabled:opacity-50"
          >
            New Game
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void begin(undefined, true)}
            className="w-full rounded-full border border-line py-2 text-xs font-semibold text-muted hover:border-brand hover:text-brand-ink"
          >
            Play featured ({home?.activeDifficulty ?? "…"})
          </button>

          <GameControls
            notesMode={notesMode}
            disabled={!session || !!locked || busy}
            onUndo={onUndo}
            onErase={onErase}
            onToggleNotes={() => setNotesMode((v) => !v)}
            onHint={onHint}
          />

          <NumberPad
            disabled={!session || !!locked || busy || selected == null}
            notesMode={notesMode}
            onDigit={onDigit}
          />

          {session?.firstSolver ? (
            <p className="text-xs text-muted">
              First solver of this pattern:{" "}
              <Link
                href={`/profile/${session.firstSolver.id}`}
                className="font-semibold text-brand-ink hover:underline"
              >
                {session.firstSolver.displayName}
              </Link>
            </p>
          ) : session ? (
            <p className="text-xs text-muted">
              Unclaimed pattern — solve first to earn profile credit.
            </p>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
