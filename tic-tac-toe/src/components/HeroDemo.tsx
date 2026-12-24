"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { FlairButton } from "@/components/FlairButton";
import {
  bestMove,
  emptyBoard,
  softMove,
  winnerOf,
  type Mark,
} from "@/lib/local-game";
import type { Cell } from "@/lib/ttt";

type Mode = "auto" | "play";

const MOVE_MS = 650;
const HOLD_MS = 2200;
const RESUME_IDLE_MS = 4500;

export function HeroDemo() {
  const [board, setBoard] = useState<Cell[]>(() => emptyBoard());
  const [turn, setTurn] = useState<Mark>("X");
  const [mode, setMode] = useState<Mode>("auto");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("Watching a match…");
  const [winLine, setWinLine] = useState<number[] | null>(null);
  const [finished, setFinished] = useState(false);
  const [enter, setEnter] = useState(false);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });

  const boardRef = useRef(board);
  const turnRef = useRef(turn);
  const modeRef = useRef(mode);
  const finishedRef = useRef(finished);
  const timers = useRef<number[]>([]);
  const idleTimer = useRef<number | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const reducedMotion = useRef(false);
  const autoRunner = useRef<() => void>(() => undefined);

  useEffect(() => {
    boardRef.current = board;
    turnRef.current = turn;
    modeRef.current = mode;
    finishedRef.current = finished;
  }, [board, turn, mode, finished]);

  const clearTimers = useCallback(() => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
  }, []);

  const schedule = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timers.current.push(id);
    return id;
  }, []);

  const clearIdle = useCallback(() => {
    if (idleTimer.current != null) {
      window.clearTimeout(idleTimer.current);
      idleTimer.current = null;
    }
  }, []);

  const resetBoard = useCallback(
    (nextMode: Mode, nextStatus: string) => {
      clearTimers();
      setBoard(emptyBoard());
      setTurn("X");
      setBusy(false);
      setWinLine(null);
      setFinished(false);
      setMode(nextMode);
      setStatus(nextStatus);
    },
    [clearTimers],
  );

  const applyOutcome = useCallback((next: Cell[], mark: Mark) => {
    const { mark: outcome, line } = winnerOf(next);
    setBoard(next);
    if (outcome === "draw") {
      setStatus(modeRef.current === "auto" ? "Draw" : "Draw — rematch?");
      setFinished(true);
      setWinLine(null);
      setBusy(false);
      return true;
    }
    if (outcome) {
      if (modeRef.current === "auto") {
        setStatus(outcome === "X" ? "X wins" : "O wins");
      } else {
        setStatus(outcome === "X" ? "You win" : "AI wins");
      }
      setWinLine(line);
      setFinished(true);
      setBusy(false);
      return true;
    }
    setTurn(mark === "X" ? "O" : "X");
    return false;
  }, []);

  const runAutoStep = useCallback(() => {
    if (modeRef.current !== "auto" || reducedMotion.current) return;

    if (finishedRef.current) {
      schedule(() => {
        if (modeRef.current !== "auto") return;
        resetBoard("auto", "Watching a match…");
        schedule(() => autoRunner.current(), 380);
      }, HOLD_MS);
      return;
    }

    const current = boardRef.current;
    const mark = turnRef.current;
    setBusy(true);
    setStatus(mark === "X" ? "X is moving…" : "O is moving…");

    schedule(() => {
      if (modeRef.current !== "auto") return;
      const idx =
        mark === "X" ? softMove(current, "X") : bestMove(current, "O");
      if (idx < 0) {
        setBusy(false);
        return;
      }
      const next = current.slice() as Cell[];
      next[idx] = mark;
      const done = applyOutcome(next, mark);
      if (!done) {
        setBusy(false);
        setStatus("Watching a match…");
        schedule(() => autoRunner.current(), MOVE_MS);
      } else {
        schedule(() => autoRunner.current(), 80);
      }
    }, MOVE_MS);
  }, [applyOutcome, resetBoard, schedule]);

  useEffect(() => {
    autoRunner.current = runAutoStep;
  }, [runAutoStep]);

  const armResumeAuto = useCallback(() => {
    clearIdle();
    idleTimer.current = window.setTimeout(() => {
      if (modeRef.current !== "play") return;
      resetBoard("auto", "Watching a match…");
      schedule(() => autoRunner.current(), 400);
    }, RESUME_IDLE_MS);
  }, [clearIdle, resetBoard, schedule]);

  useEffect(() => {
    reducedMotion.current = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const id = window.setTimeout(() => {
      setEnter(true);
      if (reducedMotion.current) {
        setMode("play");
        setStatus("Your move — you are X");
      }
    }, 40);
    if (!reducedMotion.current) {
      schedule(() => autoRunner.current(), 700);
    }
    return () => {
      window.clearTimeout(id);
      clearTimers();
      clearIdle();
    };
  }, [clearIdle, clearTimers, schedule]);

  function takeOver() {
    clearIdle();
    clearTimers();
    setMode("play");
    setBoard(emptyBoard());
    setTurn("X");
    setBusy(false);
    setWinLine(null);
    setFinished(false);
    setStatus("Your move — you are X");
  }

  function playAiReply(after: Cell[]) {
    setBusy(true);
    setStatus("AI thinking…");
    schedule(() => {
      if (modeRef.current !== "play") return;
      const idx = bestMove(after, "O");
      if (idx < 0) {
        setBusy(false);
        return;
      }
      const next = after.slice() as Cell[];
      next[idx] = "O";
      const done = applyOutcome(next, "O");
      if (!done) {
        setStatus("Your move — you are X");
        setBusy(false);
      } else {
        armResumeAuto();
      }
    }, 480);
  }

  function onCell(index: number) {
    if (mode === "auto") {
      takeOver();
      const next = emptyBoard();
      next[index] = "X";
      const done = applyOutcome(next, "X");
      if (!done) playAiReply(next);
      else armResumeAuto();
      return;
    }

    if (finished || busy || turn !== "X" || board[index]) return;
    clearIdle();
    const next = board.slice() as Cell[];
    next[index] = "X";
    const done = applyOutcome(next, "X");
    if (!done) playAiReply(next);
    else armResumeAuto();
  }

  function onReset() {
    clearIdle();
    if (mode === "play") {
      resetBoard("play", "Your move — you are X");
    } else {
      resetBoard("auto", "Watching a match…");
      schedule(() => autoRunner.current(), 380);
    }
  }

  function onWatch() {
    clearIdle();
    resetBoard("auto", "Watching a match…");
    schedule(() => autoRunner.current(), 380);
  }

  function onPointerMove(e: ReactPointerEvent<HTMLDivElement>) {
    if (reducedMotion.current || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      x: Math.max(-8, Math.min(8, -py * 14)),
      y: Math.max(-10, Math.min(10, px * 16)),
    });
  }

  function onPointerLeave() {
    setTilt({ x: 0, y: 0 });
  }

  const canInteract = mode === "auto" || (!finished && !busy && turn === "X");

  return (
    <div
      className={`hero-demo w-full max-w-[min(100%,34rem)] transition-all duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] ${
        enter ? "translate-y-0 opacity-100" : "translate-y-6 opacity-0"
      }`}
    >
      <div className="mb-4 flex items-end justify-between gap-3">
        <div>
          <p className="font-mono text-2xs uppercase tracking-[0.16em] text-muted">
            {mode === "auto" ? "Auto demo" : "Your turn"}
          </p>
          <p className="mt-1 font-display text-lg font-semibold text-body">
            {status}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {mode === "play" ? (
            <FlairButton
              variant="ghost"
              className="px-3! py-1.5! text-xs!"
              onClick={onWatch}
            >
              Watch
            </FlairButton>
          ) : null}
          <FlairButton
            variant="ghost"
            className="px-3! py-1.5! text-xs!"
            onClick={onReset}
          >
            Reset
          </FlairButton>
        </div>
      </div>

      <div
        ref={stageRef}
        className="hero-stage"
        onPointerMove={onPointerMove}
        onPointerLeave={onPointerLeave}
      >
        <div
          className={`hero-board-3d ${busy && mode === "auto" ? "is-thinking" : ""}`}
          style={{
            transform: `rotateX(${12 + tilt.x}deg) rotateY(${tilt.y}deg)`,
          }}
          role="grid"
          aria-label="Tic-tac-toe demo board"
        >
          <div className="hero-board-face">
            {board.map((cell, i) => {
              const isWin = winLine?.includes(i);
              const playable =
                (mode === "auto" && !cell) ||
                (mode === "play" && canInteract && !cell);
              return (
                <button
                  key={i}
                  type="button"
                  role="gridcell"
                  disabled={mode === "play" && !playable}
                  onClick={() => onCell(i)}
                  className={`hero-cell-3d group ${isWin ? "is-win" : ""} ${
                    playable ? "is-playable" : ""
                  }`}
                >
                  {mode === "play" && playable ? (
                    <span className="hero-cell-ghost" aria-hidden>
                      X
                    </span>
                  ) : null}
                  {cell ? (
                    <span
                      className={`cell-mark hero-mark ${
                        cell === "O" ? "is-o" : "is-x"
                      }`}
                    >
                      {cell}
                    </span>
                  ) : (
                    <span className="sr-only">Empty cell {i + 1}</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <p className="mt-5 font-mono text-2xs uppercase tracking-[0.14em] text-muted">
        {mode === "auto"
          ? "Click the board to take over"
          : "Local · no account required"}
      </p>
    </div>
  );
}
