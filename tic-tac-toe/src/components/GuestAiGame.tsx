"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Board } from "@/components/Board";
import { FlairButton } from "@/components/FlairButton";
import { WinMoment, type MatchTally, type Outcome } from "@/components/WinMoment";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { easyMove, emptyBoard, winnerOf } from "@/lib/local-game";
import { AI_DIFFICULTIES, type AiDifficulty, type Cell } from "@/lib/ttt";

const TALLY_KEY = "tictactoe_guest_tally";
const TALLY_EVENT = "tictactoe-guest-tally";
const EMPTY_TALLY: MatchTally = { wins: 0, losses: 0, draws: 0, streak: 0 };
const LOGIN_HREF = `/login?next=${encodeURIComponent("/play/ai")}`;

function subscribeTally(cb: () => void) {
  window.addEventListener(TALLY_EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(TALLY_EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

function readTally(raw: string | null): MatchTally {
  if (!raw) return EMPTY_TALLY;
  try {
    const t = JSON.parse(raw) as Partial<MatchTally>;
    const n = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0);
    return { wins: n(t.wins), losses: n(t.losses), draws: n(t.draws), streak: n(t.streak) };
  } catch {
    return EMPTY_TALLY;
  }
}

function saveTally(t: MatchTally) {
  try {
    localStorage.setItem(TALLY_KEY, JSON.stringify(t));
  } catch {
    /* private mode — tally just won't persist */
  }
  window.dispatchEvent(new Event(TALLY_EVENT));
}

function LockIcon({ className = "size-3.5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect x="5" y="11" width="14" height="9" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </svg>
  );
}

const UNLOCKS = [
  ["Medium & Hard AI", "Hard plays perfect minimax — can you force a draw?"],
  ["Every match saved", "Resume games and review your full record."],
  ["Play friends online", "Challenge friends or invite anyone by email."],
  ["One login everywhere", "Same Google account as wpseemol, Locate and Sudoku."],
] as const;

export function GuestAiGame() {
  const [board, setBoard] = useState<Cell[]>(emptyBoard);
  const [thinking, setThinking] = useState(false);
  const [over, setOver] = useState<Outcome | null>(null);
  const [winOpen, setWinOpen] = useState(false);
  const [round, setRound] = useState(1);
  const [lockedPick, setLockedPick] = useState<AiDifficulty | null>(null);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [endedAt, setEndedAt] = useState<number | null>(null);
  const timers = useRef<number[]>([]);

  const tallyRaw = useSyncExternalStore(
    subscribeTally,
    () => localStorage.getItem(TALLY_KEY),
    () => null,
  );
  const tally = readTally(tallyRaw);

  const later = useCallback((fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms));
  }, []);

  useEffect(() => {
    const list = timers.current;
    return () => list.forEach((t) => window.clearTimeout(t));
  }, []);

  const finish = useCallback(
    (result: "X" | "O" | "draw") => {
      const outcome: Outcome = result === "X" ? "you" : result === "O" ? "ai" : "draw";
      setOver(outcome);
      setEndedAt(Date.now());
      const prev = readTally(localStorage.getItem(TALLY_KEY));
      saveTally({
        wins: prev.wins + (outcome === "you" ? 1 : 0),
        losses: prev.losses + (outcome === "ai" ? 1 : 0),
        draws: prev.draws + (outcome === "draw" ? 1 : 0),
        streak: outcome === "you" ? prev.streak + 1 : 0,
      });
      later(() => setWinOpen(true), 950);
    },
    [later],
  );

  const aiTurn = useCallback(
    (current: Cell[]) => {
      setThinking(true);
      later(() => {
        const i = easyMove(current, "O");
        const next = current.slice() as Cell[];
        if (i >= 0) next[i] = "O";
        setBoard(next);
        setThinking(false);
        const { mark } = winnerOf(next);
        if (mark) finish(mark);
      }, 520);
    },
    [finish, later],
  );

  const play = (i: number) => {
    if (over || thinking || board[i]) return;
    const next = board.slice() as Cell[];
    next[i] = "X";
    setBoard(next);
    if (startedAt === null) setStartedAt(Date.now());
    const { mark } = winnerOf(next);
    if (mark) finish(mark);
    else aiTurn(next);
  };

  const newRound = useCallback(() => {
    const nextRound = round + 1;
    const fresh = emptyBoard();
    setWinOpen(false);
    setOver(null);
    setEndedAt(null);
    setBoard(fresh);
    setRound(nextRound);
    // Take turns starting: the AI opens every other round.
    const aiOpens = nextRound % 2 === 0;
    setStartedAt(aiOpens ? Date.now() : null);
    if (aiOpens) aiTurn(fresh);
  }, [round, aiTurn]);

  const { line } = winnerOf(board);
  const moves = board.filter(Boolean).length;
  const status = over
    ? over === "you"
      ? "You win! 🎉"
      : over === "ai"
        ? "AI wins this round"
        : "Draw"
    : thinking
      ? "AI is thinking…"
      : moves === 0
        ? "Your move — tap any square"
        : "Your move";

  return (
    <section
      aria-label="Play tic-tac-toe vs AI as a guest"
      className="relative overflow-hidden rounded-card border border-line bg-elev p-4 sm:p-6"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute -top-24 -right-20 size-64 rounded-full bg-brand-500/15 blur-3xl"
      />

      <div role="tablist" aria-label="AI difficulty" className="relative grid grid-cols-3 gap-1 rounded-2xl border border-line bg-surface p-1">
        {AI_DIFFICULTIES.map((d) => {
          const open = d.id === "easy";
          return (
            <button
              key={d.id}
              type="button"
              role="tab"
              aria-selected={open}
              onClick={() => (open ? undefined : setLockedPick(d.id))}
              className={`flex flex-col items-center rounded-xl px-2 py-1.5 transition active:scale-95 ${
                open ? "bg-brand-500 text-white shadow-md shadow-brand-500/30" : "text-muted hover:text-body"
              }`}
            >
              <span className="flex items-center gap-1 font-display text-sm font-bold">
                {open ? null : <LockIcon />}
                {d.label}
              </span>
              <span className={`font-mono text-[10px] ${open ? "text-white/80" : "text-muted"}`}>
                {open ? "Free" : "Sign in"}
              </span>
            </button>
          );
        })}
      </div>

      <div className="relative mt-4 flex items-center justify-between gap-3">
        <p className="font-display text-lg font-bold tracking-tight sm:text-xl" aria-live="polite">
          {status}
        </p>
        <span className="shrink-0 rounded-full border border-line bg-surface px-2.5 py-1 font-mono text-2xs text-muted">
          Round {round}
        </span>
      </div>

      <div className="relative mt-3 grid grid-cols-3 overflow-hidden rounded-xl border border-line bg-surface text-center">
        {(
          [
            ["You · X", tally.wins, "text-brand-ink"],
            ["Draws", tally.draws, "text-body"],
            ["AI · O", tally.losses, "text-body"],
          ] as const
        ).map(([label, n, tone], i) => (
          <div key={label} className={`px-2 py-2 ${i === 1 ? "border-x border-line" : ""}`}>
            <p className={`font-display text-xl font-extrabold tabular-nums ${tone}`}>{n}</p>
            <p className="font-mono text-[10px] tracking-wider text-muted uppercase">{label}</p>
          </div>
        ))}
      </div>

      <div className="relative mx-auto mt-4 w-full max-w-[min(100%,22rem)]">
        <Board
          board={board}
          disabled={Boolean(over)}
          highlightTurn={!over && !thinking}
          thinking={thinking}
          winLine={over ? line : null}
          celebrate={over === "you"}
          onMove={play}
        />
      </div>

      <div className="relative mt-4 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted">
          Guest mode · Easy AI · scores stay on this device
        </p>
        <FlairButton
          type="button"
          variant="ghost"
          className="min-h-10 px-4! py-2! text-sm!"
          disabled={thinking}
          onClick={newRound}
        >
          {over ? "Play again" : "Restart"}
        </FlairButton>
      </div>

      <WinMoment
        open={winOpen}
        matchKey={`guest-${round}`}
        outcome={over ?? "draw"}
        opponentLabel="AI"
        moves={moves}
        durationSec={
          startedAt === null ? 0 : Math.round(((endedAt ?? startedAt) - startedAt) / 1000)
        }
        tally={tally}
        tallyNote="this device"
        autoNext
        nextLabel="Play again"
        onNext={newRound}
        onClose={() => setWinOpen(false)}
        actions={
          <FlairButton href={LOGIN_HREF} variant="ghost" className="min-h-10 px-4! py-2! text-sm!">
            {over === "you" ? "Sign in to save wins & try Hard" : "Sign in to unlock Medium & Hard"}
          </FlairButton>
        }
      />

      <Dialog open={lockedPick != null} onOpenChange={(v) => (!v ? setLockedPick(null) : undefined)}>
        <DialogContent size="sm">
          <DialogHeader>
            <span className="mb-2 grid size-12 place-items-center rounded-2xl bg-linear-to-br from-brand-400 to-brand-700 text-white shadow-lg shadow-brand-500/30">
              <LockIcon className="size-6" />
            </span>
            <DialogTitle>
              {lockedPick === "hard" ? "Hard AI is for signed-in players" : "Medium AI needs a free account"}
            </DialogTitle>
            <DialogDescription>
              Sign in with Google — one tap, free, no password. You can keep playing Easy as a guest.
            </DialogDescription>
          </DialogHeader>
          <DialogBody>
            <ul className="grid gap-2">
              {UNLOCKS.map(([t, d]) => (
                <li key={t} className="flex gap-3 rounded-xl border border-line bg-surface px-3.5 py-2.5">
                  <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-signal/15 text-signal">
                    <svg viewBox="0 0 24 24" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                      <path d="m5 12.5 4.5 4.5L19 7.5" />
                    </svg>
                  </span>
                  <span>
                    <span className="block text-sm font-semibold text-body">{t}</span>
                    <span className="block text-xs text-body/75">{d}</span>
                  </span>
                </li>
              ))}
            </ul>
          </DialogBody>
          <DialogFooter>
            <FlairButton type="button" variant="ghost" className="w-full sm:w-auto" onClick={() => setLockedPick(null)}>
              Keep playing Easy
            </FlairButton>
            <FlairButton href={LOGIN_HREF} variant="primary" className="w-full sm:w-auto">
              Sign in with Google
            </FlairButton>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
